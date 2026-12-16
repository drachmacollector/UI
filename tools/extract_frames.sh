#!/usr/bin/env bash
# Frame extraction passes used for the analysis (output goes to frames/, git-ignored).
set -e
cd "$(dirname "$0")/.."
declare -A V=( [brain]="3D Brain Dashboard for multiple agents.mp4" [crypto]="Crypto trading bot sci fi.mp4" [ai]="Ai trading bot sci fi.mp4" [kronos]="Sci Fi Crypto forecasing dashboard using kronos.mp4" )
for k in "${!V[@]}"; do
  mkdir -p "frames/$k"
  ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate -show_entries format=duration -of compact "${V[$k]}"
  # overview pass (1 fps)
  ffmpeg -v error -y -i "${V[$k]}" -vf fps=1 "frames/$k/o_%03d.png"
  # scene-change pass
  ffmpeg -v error -y -i "${V[$k]}" -vf "select='gt(scene,0.02)'" -vsync vfr "frames/$k/s_%03d.png"
  python3 tools/sheet.py "frames/$k/o_*.png" "frames/${k}_overview.png" 8 240
done
# animation pass example (full fps over a segment):
#   ffmpeg -ss 3.8 -t 3.2 -i "<video>" -vf "fps=30,crop=670:480:25:300" frames/kanim/a_%03d.png
