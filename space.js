import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let scene, camera, renderer, controls;
let robotMixer;
let goldfishMixer;
let goldfishModel;
let starsGroup;
let starsMesh;
const clock = new THREE.Clock();
let lastTime = 0;
const frameRate = 60;
const frameInterval = 1000 / frameRate;

const config = {
    starCount: 100,
    goldfishPathRadius: 12,
    goldfishSwimSpeed: 0.5,
    starRotationSpeed: 0.05,
    robotScale: 1,
    goldfishScale: 2
};

init();
animate();

function init() {
    const container = document.getElementById('webgl-container');
    
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050510);
    scene.fog = new THREE.FogExp2(0x050510, 0.015);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 20);

    renderer = new THREE.WebGLRenderer({ 
        antialias: true, 
        alpha: false,
        powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 2;
    controls.maxDistance = 50;
    controls.maxPolarAngle = Math.PI / 2 + 0.1;

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 50;
    dirLight.shadow.camera.left = -20;
    dirLight.shadow.camera.right = 20;
    dirLight.shadow.camera.top = 20;
    dirLight.shadow.camera.bottom = -20;
    scene.add(dirLight);

    const pointLight = new THREE.PointLight(0x00ffff, 2, 50);
    pointLight.position.set(-5, 10, -5);
    scene.add(pointLight);

    const planeGeo = new THREE.PlaneGeometry(200, 200);
    const planeMat = new THREE.ShadowMaterial({ opacity: 0.5 });
    const plane = new THREE.Mesh(planeGeo, planeMat);
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    scene.add(plane);

    createStars();
    loadModels();

    window.addEventListener('resize', onWindowResize, { passive: true });
}

function createStars() {
    starsGroup = new THREE.Group();
    scene.add(starsGroup);

    const starGeo = new THREE.OctahedronGeometry(0.15, 0);
    const positions = [];
    const colors = [];
    const sizes = [];
    const blinkSpeeds = [];
    const offsets = [];

    const colorPalette = [
        new THREE.Color(0xffffff),
        new THREE.Color(0xffffaa),
        new THREE.Color(0xaaddff),
        new THREE.Color(0xffaaff)
    ];

    for (let i = 0; i < config.starCount; i++) {
        const radius = 25 + Math.random() * 25;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos((Math.random() * 2) - 1);
        
        const x = radius * Math.sin(phi) * Math.cos(theta);
        const y = Math.abs(radius * Math.sin(phi) * Math.sin(theta));
        const z = radius * Math.cos(phi);

        positions.push(x, y, z);

        const color = colorPalette[Math.floor(Math.random() * colorPalette.length)];
        colors.push(color.r, color.g, color.b);

        sizes.push(0.5 + Math.random() * 1.5);
        blinkSpeeds.push(1 + Math.random() * 3);
        offsets.push(Math.random() * Math.PI * 2);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1));
    geometry.setAttribute('blinkSpeed', new THREE.Float32BufferAttribute(blinkSpeeds, 1));
    geometry.setAttribute('offset', new THREE.Float32BufferAttribute(offsets, 1));

    const material = new THREE.PointsMaterial({
        size: 0.3,
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        sizeAttenuation: true
    });

    starsMesh = new THREE.Points(geometry, material);
    starsGroup.add(starsMesh);
}

function loadModels() {
    const manager = new THREE.LoadingManager();
    const progressText = document.getElementById('progress-text');
    const loadingScreen = document.getElementById('loading-screen');

    manager.onProgress = function (url, itemsLoaded, itemsTotal) {
        const percent = Math.floor((itemsLoaded / itemsTotal) * 100);
        if (progressText) {
            progressText.innerText = `加载中... ${percent}%`;
        }
    };

    manager.onLoad = function () {
        if (loadingScreen) {
            loadingScreen.style.opacity = '0';
            setTimeout(() => { 
                loadingScreen.style.display = 'none'; 
            }, 800);
        }
    };

    manager.onError = function (url) {
        console.error('加载失败:', url);
        if (progressText) {
            progressText.innerText = '加载失败，请刷新重试';
        }
    };

    const loader = new GLTFLoader(manager);

    loader.load('./MODEL/robot.glb', 
        (gltf) => {
            const robot = gltf.scene;
            robot.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
            robot.position.set(0, 0, 0);
            robot.scale.set(config.robotScale, config.robotScale, config.robotScale);
            scene.add(robot);

            if (gltf.animations && gltf.animations.length > 0) {
                robotMixer = new THREE.AnimationMixer(robot);
                gltf.animations.forEach((clip) => {
                    const action = robotMixer.clipAction(clip);
                    action.play();
                });
            }
        }, 
        (xhr) => {
            if (xhr.total > 0) {
                const percent = Math.floor((xhr.loaded / xhr.total) * 100);
                if (progressText) {
                    progressText.innerText = `加载Robot... ${percent}%`;
                }
            }
        },
        (error) => {
            console.error('Robot模型加载失败:', error);
            if (progressText) {
                progressText.innerText = 'Robot加载失败';
            }
        }
    );

    loader.load('./MODEL/goldfish.glb',
        (gltf) => {
            goldfishModel = gltf.scene;
            goldfishModel.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                }
            });
            
            goldfishModel.position.set(0, 10, 0);
            goldfishModel.scale.set(config.goldfishScale, config.goldfishScale, config.goldfishScale);
            scene.add(goldfishModel);

            if (gltf.animations && gltf.animations.length > 0) {
                goldfishMixer = new THREE.AnimationMixer(goldfishModel);
                gltf.animations.forEach((clip) => {
                    const action = goldfishMixer.clipAction(clip);
                    action.play();
                });
            }
        },
        (xhr) => {
            if (xhr.total > 0) {
                const percent = Math.floor((xhr.loaded / xhr.total) * 100);
                if (progressText) {
                    progressText.innerText = `加载Goldfish... ${percent}%`;
                }
            }
        },
        (error) => {
            console.error('Goldfish模型加载失败:', error);
            if (progressText) {
                progressText.innerText = 'Goldfish加载失败';
            }
        }
    );
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function updateStars(time) {
    if (!starsGroup) return;
    
    starsGroup.rotation.y += 0.0005;

    if (starsMesh) {
        const sizes = starsMesh.geometry.attributes.size.array;
        const blinkSpeeds = starsMesh.geometry.attributes.blinkSpeed.array;
        const offsets = starsMesh.geometry.attributes.offset.array;

        for (let i = 0; i < config.starCount; i++) {
            const blinkSpeed = blinkSpeeds[i];
            const offset = offsets[i];
            const baseSize = 0.5 + Math.random() * 1.5;
            sizes[i] = baseSize * (0.6 + 0.4 * Math.sin(time * blinkSpeed + offset));
        }

        starsMesh.geometry.attributes.size.needsUpdate = true;
    }
}

function updateGoldfish(time) {
    if (!goldfishModel) return;

    const pathRadius = config.goldfishPathRadius;
    const swimSpeed = config.goldfishSwimSpeed;
    
    const currentX = Math.cos(time * swimSpeed) * pathRadius;
    const currentZ = Math.sin(time * swimSpeed) * pathRadius;
    const currentY = 10 + Math.sin(time * swimSpeed * 2) * 2;

    goldfishModel.position.set(currentX, currentY, currentZ);

    const nextX = Math.cos((time + 0.05) * swimSpeed) * pathRadius;
    const nextZ = Math.sin((time + 0.05) * swimSpeed) * pathRadius;
    const nextY = 10 + Math.sin((time + 0.05) * swimSpeed * 2) * 2;

    goldfishModel.lookAt(nextX, nextY, nextZ);
}

function animate() {
    requestAnimationFrame(animate);

    const currentTime = performance.now();
    const deltaTime = currentTime - lastTime;

    if (deltaTime >= frameInterval) {
        lastTime = currentTime - (deltaTime % frameInterval);
        
        const delta = clock.getDelta();
        const time = clock.getElapsedTime();

        if (robotMixer) {
            robotMixer.update(delta);
        }

        if (goldfishMixer) {
            goldfishMixer.update(delta);
        }

        updateGoldfish(time);
        updateStars(time);

        controls.update();
        renderer.render(scene, camera);
    }
}

export function disposeScene() {
    if (!scene) return;

    scene.traverse(object => {
        if (!object.isMesh) return;
        
        if (object.geometry) {
            object.geometry.dispose();
        }
        
        if (object.material) {
            if (Array.isArray(object.material)) {
                object.material.forEach(material => disposeMaterial(material));
            } else {
                disposeMaterial(object.material);
            }
        }
    });

    if (renderer) {
        renderer.dispose();
    }

    if (controls) {
        controls.dispose();
    }

    if (robotMixer) {
        robotMixer.stopAllAction();
    }

    if (goldfishMixer) {
        goldfishMixer.stopAllAction();
    }
}

function disposeMaterial(material) {
    material.dispose();
    
    for (const key of Object.keys(material)) {
        const value = material[key];
        if (value && typeof value === 'object' && 'minFilter' in value) {
            value.dispose();
        }
    }
}

window.addEventListener('beforeunload', disposeScene);
