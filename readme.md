# Instagram Private CLI

A Node.js command-line tool for downloading media content from Instagram profiles using the Instagram Private API.

## Features

- 📸 Download all photos from any Instagram profile
- 🎬 Download all videos from any Instagram profile
- 🎯 Filter downloads by media type (photos only, videos only, or all)
- 📝 Save post captions as separate text files
- 🔄 Automatic pagination to fetch all posts
- 📁 Organized file structure with sanitized filenames
- 🔐 Secure credential management via environment variables or JSON file

## Prerequisites

- Node.js (version 12 or higher)
- An Instagram account for authentication

## Installation

1. Clone or download this repository
2. Install the required dependency:

```bash
npm install instagram-private-api
```

## Configuration

### Method 1: Environment Variables (Recommended)

Set your Instagram credentials as environment variables:

```bash
export IG_USERNAME="your_instagram_username"
export IG_PASSWORD="your_instagram_password"
```

### Method 2: Credentials File

Create a file named `instagram_credentials.json` in the same directory as the script:

```json
{
  "username": "your_instagram_username",
  "password": "your_instagram_password"
}
```

**⚠️ Security Warning**: If using the credentials file method, make sure to add `instagram_credentials.json` to your `.gitignore` file to avoid committing sensitive information.

## Usage

### Basic Usage

Download all media from a profile:

```bash
node instagram-private-cli.js profile <target_username>
```

### Filter by Media Type

Download only photos:

```bash
node instagram-private-cli.js profile <target_username> --type=photo
```

Download only videos:

```bash
node instagram-private-cli.js profile <target_username> --type=video
```

Download all media (default):

```bash
node instagram-private-cli.js profile <target_username> --type=all
```

### Examples

```bash
# Download all media from @natgeo
node instagram-private-cli.js profile natgeo

# Download only photos from @natgeo
node instagram-private-cli.js profile natgeo --type=photo

# Download only videos from @natgeo
node instagram-private-cli.js profile natgeo --type=video
```

## Output Structure

The script creates the following directory structure:

```
<target_username>/
├── photo1.jpg
├── video1.mp4
├── photo2.jpg
└── posttext/
    ├── photo1.txt
    ├── video1.txt
    └── photo2.txt
```

- Media files are saved in the main directory named after the target username
- Post captions are saved as `.txt` files in the `posttext/` subdirectory
- Filenames are derived from post captions (sanitized and truncated to 50 characters)
- If a post has no caption, the original filename from Instagram is used
- Duplicate filenames are automatically handled with numeric suffixes

## Supported Media Types

- **Photos**: Single images from regular posts
- **Videos**: Video content from posts
- **Carousel Posts**: Multiple photos/videos in a single post (all items are downloaded separately)

## Error Handling

- The script gracefully handles network errors during downloads
- Invalid credentials will result in a clear error message
- Missing dependencies are detected and reported with installation instructions
- Failed downloads are logged but don't stop the overall process

## Limitations

- Requires a valid Instagram account for authentication
- Subject to Instagram's rate limiting and terms of service
- Cannot download from private accounts unless you follow them
- Cannot download Stories or IGTV content (only feed posts)

## Troubleshooting

### "Missing dependency: instagram-private-api"

Run: `npm install instagram-private-api`

### "Missing credentials" error

Make sure you've set the environment variables or created the `instagram_credentials.json` file with valid credentials.

### Rate limiting issues

If you encounter rate limiting, try:
- Adding delays between requests
- Using the tool sparingly
- Ensuring your account is in good standing

## Legal Notice

This tool is for educational and personal use only. Users are responsible for complying with Instagram's Terms of Service and applicable laws. The authors are not responsible for any misuse of this tool.

## Dependencies

- [`instagram-private-api`](https://www.npmjs.com/package/instagram-private-api) - Unofficial Instagram Private API client

## License

This project is provided as-is for educational purposes. Please use responsibly and in accordance with Instagram's Terms of Service.
