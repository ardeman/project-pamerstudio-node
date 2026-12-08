#!/bin/sh
# Joins the frames from shots.py into one mp4; shot 7 (frames 232-267) becomes
# a split screen, P2 on top and P1 below. No sound and no text: the edit adds those.
#   sh krida/shorts/blender/animatic.sh krida/out/shorts/anim
set -e
dir=${1:-krida/out/shorts/anim}
ffmpeg -y -loglevel error \
  -framerate 30 -start_number 1 -i "$dir/main/%04d.png" \
  -framerate 30 -start_number 232 -i "$dir/s7b/%04d.png" \
  -filter_complex "[0]split=3[a][m][c];\
[a]trim=start_frame=0:end_frame=231,setpts=PTS-STARTPTS[pre];\
[m]trim=start_frame=231:end_frame=267,setpts=PTS-STARTPTS,crop=iw:ih/2:0:ih/8[top];\
[1]crop=iw:ih/2:0:ih/8,setpts=PTS-STARTPTS[bot];[top][bot]vstack[split];\
[c]trim=start_frame=267,setpts=PTS-STARTPTS[post];\
[pre][split][post]concat=n=3:v=1,format=yuv420p" \
  -c:v libx264 -crf 20 "$dir/animatic.mp4"
echo "$dir/animatic.mp4"
