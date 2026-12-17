/* Storyboard setup. This is the only file most projects change.
 *
 * cuts:       one entry per video you want to switch between. With one cut the switch is hidden.
 *             src         the video file the page plays (a web proxy: H.264 MP4, 720p, under ~30 MB)
 *             transcript  word-timed captions, { words: [{ w, s, e }], captions: [{ s, e, text }] }
 *             baked       true for a finished cut whose overlays are already in the picture: notes only
 * subject:    who or what is on camera, used in the "Around ..." placement label
 * accent:     the one highlight color of the editor
 * audiences:  who a note can be for. "internal" and "claude" are built in; add or rename the others
 *             (the key is stored on each note, so rename the label, not the key, once notes exist)
 */
window.STORYBOARD_CONFIG = {
  title: 'Video Storyboard',
  storageKey: 'video-storyboard-v2',
  subject: 'the speaker',
  accent: '#3bcdcc',
  cuts: [
    { key: 'main', label: 'Main cut', src: 'media/main.mp4', transcript: 'transcript/main.json' },
    // { key: 'short', label: 'Short cut', src: 'media/short.mp4', transcript: 'transcript/short.json' },
  ],
  audiences: {
    internal: { label: 'Internal', color: '#ffc46b' },
    claude: { label: 'Claude', pin: 'C' },
    videographer: { label: 'Videographer', pin: 'V', color: '#a99bff' },
    animator: { label: 'Animator', pin: 'A', color: '#7fe3a8', tag: 'For the animator' },
  },
};
