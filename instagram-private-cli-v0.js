const fs = require('fs');
const path = require('path');
const https = require('https');

// Attempt to import the Instagram private API.  Note that this package is not
// included in the starter template.  You must install it yourself in your
// project (e.g. run `npm install instagram-private-api`) before executing
// this script.  If the module is missing, the require call will throw.  In
// that case the error will be shown to the user and they will know to
// install the dependency.
let IgApiClient;
try {
  ({ IgApiClient } = require('instagram-private-api'));
} catch (err) {
  console.error('Missing dependency: instagram-private-api. Please run `npm install instagram-private-api` before using this script.');
  throw err;
}

/**
 * Helper to log in to Instagram using the private API.  Credentials are
 * supplied via environment variables IG_USERNAME and IG_PASSWORD.  This
 * function instantiates a new API client, configures it with a device
 * fingerprint based on the username, and performs the login.  If the
 * environment variables are not set, an error is thrown.
 *
 * @returns {Promise<IgApiClient>} A logged-in API client instance.
 */
async function login() {
  /**
   * Resolve credentials from environment variables or a JSON file.  This
   * helper allows the user to place a file named `instagram_credentials.json`
   * next to this script containing a simple object with `username` and
   * `password` fields.  If the environment variables IG_USERNAME and
   * IG_PASSWORD are set they take precedence.  The JSON file is only
   * consulted if the environment variables are missing.
   */
  function getCredentials() {
    let username = process.env.IG_USERNAME;
    let password = process.env.IG_PASSWORD;
    if (!username || !password) {
      // Attempt to read credentials from a local JSON file.  We use
      // __dirname to find the directory in which this script resides.
      const credentialsPath = path.join(__dirname, 'instagram_credentials.json');
      try {
        const raw = fs.readFileSync(credentialsPath, 'utf8');
        const obj = JSON.parse(raw);
        username = username || obj.username || obj.IG_USERNAME;
        password = password || obj.password || obj.IG_PASSWORD;
      } catch (err) {
        // Intentionally silent: missing or unreadable file simply means
        // credentials remain undefined.  We will throw below if still
        // undefined.
      }
    }
    return { username, password };
  }
  const { username, password } = getCredentials();
  if (!username || !password) {
    throw new Error('Missing credentials. Set IG_USERNAME and IG_PASSWORD environment variables or create instagram_credentials.json with "username" and "password" fields.');
  }
  const ig = new IgApiClient();
  // Generate a consistent device fingerprint so Instagram recognises the
  // device across sessions.  Without this call the API may behave
  // inconsistently.
  ig.state.generateDevice(username);
  // Perform the actual login.  This returns an authenticated session and
  // populates cookies internally on the IgApiClient instance.  If the
  // credentials are invalid an exception will be thrown.
  await ig.account.login(username, password);
  return ig;
}

/**
 * Parse command-line arguments.  This script expects commands in the form:
 *   node instagram-private-cli.js profile <targetUsername> [--type=all|photo|video]
 * The returned object contains the command, the target username and the
 * optional type filter.
 *
 * @returns {{command: string, target: string, type: string}}
 */
function parseArgs() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    return { command: 'help' };
  }
  const command = args[0];
  if (command === 'profile') {
    if (args.length < 2) {
      return { command: 'help' };
    }
    const target = args[1];
    // Default to all media types if no flag is provided.
    let type = 'all';
    for (const arg of args.slice(2)) {
      if (arg.startsWith('--type=')) {
        const value = arg.split('=')[1];
        if (['all', 'photo', 'video'].includes(value)) {
          type = value;
        }
      }
    }
    return { command, target, type };
  }
  return { command: 'help' };
}

/**
 * Extract all media URLs from a feed item returned by the Instagram private
 * API.  Each media object contains a `type` field describing whether it
 * represents a photo or a video, along with the direct download URL.  The
 * private API exposes different structures for photos, videos and carousel
 * posts; this helper normalises them into a flat array.
 *
 * @param {any} item A feed item as returned by ig.feed.user().items().
 * @returns {{url: string, type: 'photo' | 'video'}[]} List of media
 */
function extractMedia(item) {
  const results = [];
  // Media type 1: single photo
  if (item.media_type === 1 && item.image_versions2 && item.image_versions2.candidates) {
    const imageUrl = item.image_versions2.candidates[0]?.url;
    if (imageUrl) {
      results.push({ url: imageUrl, type: 'photo' });
    }
  }
  // Media type 2: single video
  else if (item.media_type === 2 && item.video_versions) {
    const videoUrl = item.video_versions[0]?.url;
    if (videoUrl) {
      results.push({ url: videoUrl, type: 'video' });
    }
  }
  // Media type 8: carousel (multiple media).  Each entry in carousel_media
  // may itself be a photo or a video.
  else if (item.media_type === 8 && Array.isArray(item.carousel_media)) {
    for (const sub of item.carousel_media) {
      if (sub.media_type === 1 && sub.image_versions2 && sub.image_versions2.candidates) {
        const imageUrl = sub.image_versions2.candidates[0]?.url;
        if (imageUrl) {
          results.push({ url: imageUrl, type: 'photo' });
        }
      } else if (sub.media_type === 2 && sub.video_versions) {
        const videoUrl = sub.video_versions[0]?.url;
        if (videoUrl) {
          results.push({ url: videoUrl, type: 'video' });
        }
      }
    }
  }
  return results;
}

/**
 * Download a file from a remote URL and store it in the given directory.
 * The filename is automatically derived from the last segment of the URL
 * before any query parameters.  The function returns a promise that
 * resolves when the download completes.
 *
 * @param {string} url The URL of the media to download.
 * @param {string} destDir The directory into which the file should be saved.
 */
function downloadFile(url, destDir) {
  return new Promise((resolve, reject) => {
    try {
      // Ensure destination directory exists
      if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
      }
      const parsed = new URL(url);
      // Derive a filename from the URL path and strip query parameters
      const base = path.basename(parsed.pathname);
      const destPath = path.join(destDir, base);
      const file = fs.createWriteStream(destPath);
      https.get(url, (res) => {
        res.pipe(file);
        file.on('finish', () => {
          file.close(() => resolve());
        });
      }).on('error', (err) => {
        fs.unlink(destPath, () => {});
        console.error(`Failed to download ${url}: ${err.message}`);
        resolve();
      });
    } catch (err) {
      console.error(`Error preparing download for ${url}: ${err.message}`);
      resolve();
    }
  });
}

/**
 * Download all media from a user's profile.  This function logs in using
 * environment variables, fetches the feed of the target user, filters
 * according to the requested media type and then downloads each item to
 * disk.  Files are stored in a directory named after the target user.
 *
 * @param {string} targetUsername The Instagram username to download.
 * @param {'all' | 'photo' | 'video'} type The type of content to download.
 */
async function downloadProfile(targetUsername, type) {
  console.log(`Fetching posts for @${targetUsername}…`);
  const ig = await login();
  const userId = await ig.user.getIdByUsername(targetUsername);
  const feed = ig.feed.user(userId);
  let allItems = [];
  // Fetch pages until there are no more available.  The private API
  // automatically handles pagination when calling items() repeatedly.
  do {
    const items = await feed.items();
    allItems = allItems.concat(items);
  } while (feed.isMoreAvailable());
  if (allItems.length === 0) {
    console.log('No posts found.');
    return;
  }
  // Flatten the media list from all items and apply filtering.
  const allMedia = [];
  for (const item of allItems) {
    const medias = extractMedia(item);
    for (const media of medias) {
      if (type === 'all' || type === media.type) {
        allMedia.push(media);
      }
    }
  }
  if (allMedia.length === 0) {
    console.log('No media matched your filter.');
    return;
  }
  const destDir = path.join(process.cwd(), targetUsername);
  console.log(`Downloading ${allMedia.length} file(s) into ${destDir}`);
  for (const media of allMedia) {
    console.log(`Downloading ${media.url}…`);
    await downloadFile(media.url, destDir);
  }
  console.log('Download complete.');
}

/**
 * Display a simple usage guide.
 */
function printHelp() {
  console.log('Usage: IG_USERNAME=<user> IG_PASSWORD=<pass> node instagram-private-cli.js profile <targetUsername> [--type=all|photo|video]');
  console.log();
  console.log('Commands:');
  console.log('  profile <username>    Download posts from a user.');
  console.log();
  console.log('Options:');
  console.log('  --type=all|photo|video   Filter which media to download (default: all).');
  console.log();
  console.log('Environment variables IG_USERNAME and IG_PASSWORD must be set for login.');
}

// Entrypoint
(async () => {
  const args = parseArgs();
  if (args.command === 'profile') {
    try {
      await downloadProfile(args.target, args.type);
    } catch (err) {
      console.error(`Error: ${err.message}`);
    }
  } else {
    printHelp();
  }
})();