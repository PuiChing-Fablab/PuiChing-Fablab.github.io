# GDTE 2026 football highlights

The homepage and the Activities video library share the full 60-second edit
from `2026_GDTE_人形機器人足球賽精華_1分鐘.mp4` and its matching JPEG cover.
The edit includes Traditional Chinese and English subtitles in the picture.
Both players load on demand and use the same versioned download URL.

The web copy retains all 3,000 frames at 1920 × 1080 and 50 fps. It uses H.264
High Profile 4.2, the original AAC stereo stream and MP4 fast start. The
studio export and the two-minute cut are not needed on the web server.

To regenerate the web copy from the one-minute export, run in this directory

```sh
ffmpeg -i "$SOURCE" -map 0:v:0 -map 0:a:0 -map_metadata -1 -map_chapters -1 \
  -c:v libx264 -pix_fmt yuv420p -preset medium -crf 21 -profile:v high \
  -level:v 4.2 -maxrate 6600k -bufsize 10M -g 100 -c:a copy \
  -movflags +faststart -write_tmcd 0 gdte-highlights.mp4
```

Use the first 12 characters of each file’s SHA-256 for the `?v=` values in
`pages/home.html` and `pages/activities.html`.
