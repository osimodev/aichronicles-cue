# clips/

This folder is empty on purpose. Put your own audio or video here and point a cue at it:

```json
{"question": "Say this line.", "clip": "clips/line1.mp3"}
```

```json
{"title": "A test", "series": [
  {"clip": "clips/q1.mp3", "question": "First line"},
  {"clip": "clips/q2.m4a", "question": "Second line"}
]}
```

Supported types are mp3, m4a, wav, and mp4. A cue can also use an https URL in `clip`, or you can drop or pick a file on the phone.

Do not commit copyrighted recordings (film dialogue, music, or other licensed audio).
