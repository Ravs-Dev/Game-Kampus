import * as THREE from 'three';

// Jalur jalan kaki di luar massa bangunan pada denah yang dimodelkan.
export const CAMPUS_WAYPOINTS = [
  new THREE.Vector3(-8, 0, 31),
  new THREE.Vector3(13, 0, 31),
  new THREE.Vector3(18, 0, 19),
  new THREE.Vector3(18, 0, -14),
  new THREE.Vector3(13, 0, -27),
  new THREE.Vector3(2, 0, -33),
  new THREE.Vector3(-20, 0, -33),
  new THREE.Vector3(-22, 0, -3),
  new THREE.Vector3(-8, 0, -2),
  new THREE.Vector3(-8, 0, 24)
];

// Area pemicu informasi tiap massa gedung.
export const BUILDING_ZONES = [
  {
    name: 'Gedung A',
    description: 'Massa utama sisi kiri pada denah kampus UBBG.',
    position: new THREE.Vector3(-29, 0, 12),
    radius: 8
  },
  {
    name: 'Gedung B',
    description: 'Massa bangunan bertingkat di sisi bawah-tengah denah.',
    position: new THREE.Vector3(-8, 0, -17),
    radius: 8
  },
  {
    name: 'Gedung C',
    description: 'Massa bangunan tengah dengan akses courtyard.',
    position: new THREE.Vector3(6, 0, 8),
    radius: 7
  },
  {
    name: 'Gedung D',
    description: 'Massa bangunan sisi kanan pada denah kampus UBBG.',
    position: new THREE.Vector3(31, 0, 1),
    radius: 9
  }
];
