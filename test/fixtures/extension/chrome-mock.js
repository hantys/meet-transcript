globalThis.chrome = {
  runtime: {
    sendMessage: () => Promise.resolve({ online: true, ok: true, meetingId: 1 }),
    onMessage: { addListener: () => {} },
  },
};
