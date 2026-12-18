export const catalogPath = "**/api/v1/public/music/home";
export const streamPath = "**/api/v1/public/files/*.wav";
export const track = {
  fileId: 1,
  title: "Quiet Bloom",
  artist: "Clara Vance",
  duration: 16,
  src: "/api/v1/public/files/first.wav",
};
export const catalog = {
  code: 200,
  message: "Success",
  data: [
    track,
    { ...track, fileId: 2, title: "Second track", src: "/api/v1/public/files/second.wav" },
  ],
};
