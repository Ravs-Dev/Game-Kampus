import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class AssetLoader {
  constructor(uiManager) {
    this.loader = new GLTFLoader();
    this.uiManager = uiManager;
  }

  async loadGLTF(url) {
    try {
      // Cek dulu apakah file benar-benar ada dan bukan HTML fallback dari Vite
      const response = await fetch(url);
      const contentType = response.headers.get('content-type') || '';

      if (!response.ok || contentType.includes('text/html')) {
        console.warn(`File ${url} belum ada, memakai objek pengganti.`);
        return null;
      }

      return new Promise((resolve) => {
        this.loader.load(
          url,
          (gltf) => resolve(gltf),
          (xhr) => {
            if (xhr.total > 0) {
              const percent = Math.round((xhr.loaded / xhr.total) * 100);
              this.uiManager.updateLoading(percent);
            }
          },
          () => resolve(null)
        );
      });
    } catch (error) {
      console.warn(`Gagal memuat ${url}, memakai objek pengganti.`);
      return null;
    }
  }
}