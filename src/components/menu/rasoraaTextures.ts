import * as THREE from 'three';

const MENU_PAGE_TEXTURES = Array.from({ length: 12 }, (_, index) =>
  `/menu-folio/menu-page-${String(index + 1).padStart(2, '0')}.webp`
);

function loadPageImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to load menu page: ${src}`));
    image.src = src;
  });
}

export async function generateRasoraaTextures(): Promise<THREE.Texture[]> {
  const images = await Promise.all(MENU_PAGE_TEXTURES.map(loadPageImage));

  return images.map((image) => {
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  });
}