// Stable manifest entry point. Site rules and reusable runtime are in adapters/.
globalThis.JingSouUploadRuntime?.start().catch((error) => console.warn("镜搜上传适配器启动失败", error));
