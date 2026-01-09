// ========================================
// PAYS D'AMOUR - SCRIPT PRINCIPAL (VRMA)
// ========================================

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { VRMAnimationLoaderPlugin, createVRMAnimationClip } from '@pixiv/three-vrm-animation';

// ========================================
// CONFIGURATION - LISTES HARDCODÉES
// ========================================

const MALE_MODELS = [
    { label: "Adam", url: "./avatars/garçon/adam.vrm" },
    { label: "Goku", url: "./avatars/garçon/goku.vrm" },
    { label: "Haru", url: "./avatars/garçon/Haru.vrm" },
    { label: "Hugo", url: "./avatars/garçon/hugo.vrm" },
    { label: "Leo", url: "./avatars/garçon/leo.vrm" },
    { label: "Ryota", url: "./avatars/garçon/Ryota.vrm" }
];

const FEMALE_MODELS = [
    { label: "Ayumi", url: "./avatars/fille/Ayumi.vrm" },
    { label: "Bulma", url: "./avatars/fille/bulma.vrm" },
    { label: "Keikan", url: "./avatars/fille/keikan.vrm" },
    { label: "Lisa", url: "./avatars/fille/lisa.vrm" },
    { label: "Lola", url: "./avatars/fille/lola.vrm" },
    { label: "Miku", url: "./avatars/fille/miku.vrm" },
    { label: "Minayo", url: "./avatars/fille/minayo.vrm" },
    { label: "Sara", url: "./avatars/fille/sara.vrm" },
    { label: "Sarah", url: "./avatars/fille/sarah.vrm" },
    { label: "Schoolgirl", url: "./avatars/fille/schoolgirl.vrm" },
    { label: "Soaid", url: "./avatars/fille/Soaid.vrm" },
    { label: "Veta", url: "./avatars/fille/Veta.vrm" },
    { label: "Pays Female 01", url: "./avatars/fille/Pays_dAmour_Female_01.vrm" }
];

const VRMA_ANIMATIONS = [
    { label: "Angry", url: "./VRMA/Angry.vrma" },
    { label: "Blush", url: "./VRMA/Blush.vrma" },
    { label: "Clapping", url: "./VRMA/Clapping.vrma" },
    { label: "Goodbye", url: "./VRMA/Goodbye.vrma" },
    { label: "Jump", url: "./VRMA/Jump.vrma" },
    { label: "LookAround", url: "./VRMA/LookAround.vrma" },
    { label: "Relax", url: "./VRMA/Relax.vrma" },
    { label: "Sad", url: "./VRMA/Sad.vrma" },
    { label: "Sleepy", url: "./VRMA/Sleepy.vrma" },
    { label: "Surprised", url: "./VRMA/Surprised.vrma" },
    { label: "Thinking", url: "./VRMA/Thinking.vrma" }
];

// Os importants à capturer pour la pose de base
const IMPORTANT_BONES = [
    'hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
    'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand',
    'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
    'leftUpperLeg', 'leftLowerLeg', 'leftFoot',
    'rightUpperLeg', 'rightLowerLeg', 'rightFoot'
];

// ========================================
// ÉTAT GLOBAL
// ========================================

const state = {
    male: {
        firstName: '', lastName: '', xp: 0, avatar: '',
        vrm: null, scene: null, camera: null, renderer: null, controls: null, clock: null,
        mixer: null,
        action: null,
        currentVrmaClip: null,
        currentVrmaName: '',
        basePoseMap: new Map(),
        isReady: false
    },
    female: {
        firstName: '', lastName: '', xp: 0, avatar: '',
        vrm: null, scene: null, camera: null, renderer: null, controls: null, clock: null,
        mixer: null,
        action: null,
        currentVrmaClip: null,
        currentVrmaName: '',
        basePoseMap: new Map(),
        isReady: false
    }
};

// Loader GLTF partagé avec plugins VRM
let sharedLoader = null;

function getSharedLoader() {
    if (!sharedLoader) {
        sharedLoader = new GLTFLoader();
        sharedLoader.register((parser) => new VRMLoaderPlugin(parser));
        sharedLoader.register((parser) => new VRMAnimationLoaderPlugin(parser));
    }
    return sharedLoader;
}

// ========================================
// INITIALISATION
// ========================================

document.addEventListener('DOMContentLoaded', () => {
    initSVGGradient();
    loadFromLocalStorage();
    populateAvatarSelects();
    populateVrmaSelects();
    setupEventListeners();
    initViewers();
    updateUI();
    calculateLoveScore();
});

function initSVGGradient() {
    const svg = document.querySelector('.score-circle svg');
    if (svg) {
        const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        defs.innerHTML = `<linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" style="stop-color:#ff6b9d"/><stop offset="100%" style="stop-color:#4ecdc4"/></linearGradient>`;
        svg.insertBefore(defs, svg.firstChild);
    }
}

// ========================================
// GESTION DE LA POSE DE BASE
// ========================================

function captureBasePose(gender) {
    const s = state[gender];
    s.basePoseMap = new Map();

    if (!s.vrm?.humanoid) {
        console.log(`[${gender}] Pas d'humanoid, skip captureBasePose`);
        return;
    }

    for (const boneName of IMPORTANT_BONES) {
        try {
            const node = s.vrm.humanoid.getNormalizedBoneNode(boneName);
            if (node) {
                s.basePoseMap.set(boneName, {
                    quaternion: node.quaternion.clone(),
                    position: node.position.clone()
                });
            }
        } catch (e) {
            // Os non trouvé, on ignore silencieusement
        }
    }

    // Capturer aussi la position globale du VRM
    if (s.vrm.scene) {
        s.basePoseMap.set('__vrmScene__', {
            position: s.vrm.scene.position.clone(),
            quaternion: s.vrm.scene.quaternion.clone()
        });
    }

    console.log(`[${gender}] Base pose capturée:`, s.basePoseMap.size, 'éléments');
}

function restoreBasePose(gender) {
    const s = state[gender];

    if (!s.basePoseMap || s.basePoseMap.size === 0) {
        console.log(`[${gender}] Pas de pose de base à restaurer`);
        return;
    }

    if (!s.vrm?.humanoid) {
        console.log(`[${gender}] Pas d'humanoid pour restaurer`);
        return;
    }

    for (const [boneName, data] of s.basePoseMap) {
        if (boneName === '__vrmScene__') {
            // Restaurer la position/rotation globale du VRM
            if (s.vrm.scene) {
                s.vrm.scene.position.copy(data.position);
                s.vrm.scene.quaternion.copy(data.quaternion);
            }
            continue;
        }

        try {
            const node = s.vrm.humanoid.getNormalizedBoneNode(boneName);
            if (node) {
                node.quaternion.copy(data.quaternion);
                node.position.copy(data.position);
            }
        } catch (e) {
            // Os non trouvé, on ignore silencieusement
        }
    }

    // Mettre à jour le VRM
    if (s.vrm.update) {
        s.vrm.update(0);
    }

    console.log(`[${gender}] Base pose restaurée`);
}

// ========================================
// CHARGEMENT VRM
// ========================================

async function loadVRM(gender, url) {
    const s = state[gender];
    const loaderOverlay = document.getElementById(gender + 'Loader');

    loaderOverlay?.classList.add('active');
    s.isReady = false;

    // Arrêter animation en cours
    if (s.action) {
        s.action.stop();
        s.action = null;
    }
    if (s.mixer) {
        s.mixer.stopAllAction();
        s.mixer = null;
    }
    s.currentVrmaClip = null;
    s.currentVrmaName = '';
    updateVrmaCurrentLabel(gender, 'Aucune');

    // Supprimer l'ancien VRM
    if (s.vrm) {
        s.scene.remove(s.vrm.scene);
        VRMUtils.deepDispose(s.vrm.scene);
        s.vrm = null;
    }

    const loader = getSharedLoader();

    try {
        console.log(`[${gender}] Chargement VRM:`, url);
        const gltf = await loader.loadAsync(url);
        const vrm = gltf.userData.vrm;

        if (!vrm) {
            throw new Error('VRM non trouvé dans le fichier');
        }

        // Optimisations VRM
        VRMUtils.rotateVRM0(vrm);

        // Centrer verticalement
        const box = new THREE.Box3().setFromObject(vrm.scene);
        vrm.scene.position.y = -box.min.y;

        // Shadows
        vrm.scene.traverse(o => {
            if (o.isMesh) {
                o.castShadow = true;
                o.receiveShadow = true;
            }
        });

        // Ajouter à la scène
        s.scene.add(vrm.scene);
        s.vrm = vrm;
        s.avatar = url;

        // Créer le mixer pour les animations
        s.mixer = new THREE.AnimationMixer(vrm.scene);

        // IMPORTANT: Capturer la pose de base APRÈS chargement
        captureBasePose(gender);

        s.isReady = true;
        console.log(`[${gender}] VRM chargé avec succès`);

        saveToLocalStorage();
        calculateLoveScore();

    } catch (e) {
        console.error(`[${gender}] Erreur chargement VRM:`, e);
    } finally {
        loaderOverlay?.classList.remove('active');
    }
}

// ========================================
// CHARGEMENT ET LECTURE VRMA
// ========================================

async function loadVRMAClip(gender, vrmaUrl, vrmaName) {
    const s = state[gender];

    if (!s.vrm || !s.isReady) {
        console.log(`[${gender}] VRM non prêt, impossible de charger VRMA`);
        return false;
    }

    const loader = getSharedLoader();

    try {
        console.log(`[${gender}] Chargement VRMA:`, vrmaUrl);
        const gltf = await loader.loadAsync(vrmaUrl);

        const vrmAnimations = gltf.userData.vrmAnimations;
        if (!vrmAnimations || vrmAnimations.length === 0) {
            console.error(`[${gender}] Pas d'animations VRMA dans le fichier`);
            return false;
        }

        const vrmAnimData = vrmAnimations[0];
        const clip = createVRMAnimationClip(vrmAnimData, s.vrm);

        s.currentVrmaClip = clip;
        s.currentVrmaName = vrmaName || 'Animation';
        updateVrmaCurrentLabel(gender, s.currentVrmaName);

        console.log(`[${gender}] VRMA chargé:`, vrmaName);
        return true;

    } catch (e) {
        console.error(`[${gender}] Erreur chargement VRMA:`, e);
        return false;
    }
}

// ========================================
// CONTRÔLES D'ANIMATION
// ========================================

window.playVRMA = function (gender) {
    const s = state[gender];

    if (!s.vrm || !s.mixer) {
        console.log(`[${gender}] VRM ou mixer non prêt`);
        return;
    }

    // Si on a une action en pause, reprendre
    if (s.action && s.action.paused) {
        s.action.paused = false;
        console.log(`[${gender}] Animation reprise`);
        return;
    }

    // Sinon, jouer le clip chargé
    if (!s.currentVrmaClip) {
        console.log(`[${gender}] Aucun clip VRMA chargé, sélectionnez une animation`);
        return;
    }

    // Arrêter action existante
    if (s.action) {
        s.action.stop();
    }

    // IMPORTANT: Restaurer la pose de base AVANT de jouer
    restoreBasePose(gender);

    // Créer et jouer la nouvelle action
    s.action = s.mixer.clipAction(s.currentVrmaClip);
    s.action.setLoop(THREE.LoopRepeat);
    s.action.reset().play();

    console.log(`[${gender}] Animation démarrée:`, s.currentVrmaName);
};

window.pauseVRMA = function (gender) {
    const s = state[gender];

    if (s.action) {
        s.action.paused = !s.action.paused;
        console.log(`[${gender}] Animation`, s.action.paused ? 'en pause' : 'reprise');
    }
};

window.stopVRMA = function (gender) {
    const s = state[gender];

    if (s.action) {
        s.action.stop();
        s.action = null;
    }

    if (s.mixer) {
        s.mixer.stopAllAction();
    }

    // IMPORTANT: Restaurer la pose de base
    restoreBasePose(gender);

    console.log(`[${gender}] Animation arrêtée, pose restaurée`);
};

window.playCoucou = async function (gender) {
    const s = state[gender];

    if (!s.vrm || !s.isReady) {
        console.log(`[${gender}] VRM non prêt pour Coucou`);
        return;
    }

    // Charger Goodbye.vrma
    const success = await loadVRMAClip(gender, './VRMA/Goodbye.vrma', 'Coucou 👋');
    if (success) {
        playVRMA(gender);
    }
};

// ========================================
// AUTRES FONCTIONS (Émotions, XP, Rotation)
// ========================================

window.setEmotion = function (gender, emotionName) {
    const vrm = state[gender].vrm;
    if (!vrm?.expressionManager) return;

    // Reset toutes les émotions
    ['joy', 'angry', 'fun', 'sorrow', 'surprised'].forEach(e => {
        try { vrm.expressionManager.setValue(e, 0); } catch (err) { }
    });

    // Appliquer la nouvelle
    if (emotionName !== 'neutral') {
        try { vrm.expressionManager.setValue(emotionName, 1.0); } catch (err) { }
    }
};

window.toggleRotation = function (gender) {
    const btn = document.getElementById(gender + 'RotateBtn');
    if (state[gender].controls) {
        state[gender].controls.autoRotate = !state[gender].controls.autoRotate;
        btn?.classList.toggle('active', state[gender].controls.autoRotate);
    }
};

window.addXP = function (gender, amount) {
    state[gender].xp += amount;
    updateUI();
    saveToLocalStorage();
    calculateLoveScore();
};

window.resetXP = function (gender) {
    state[gender].xp = 0;
    updateUI();
    saveToLocalStorage();
    calculateLoveScore();
};

// ========================================
// INITIALISATION 3D
// ========================================

function initViewers() {
    initViewer('male');
    initViewer('female');
}

function initViewer(gender) {
    const canvas = document.getElementById(gender + 'Canvas');
    const container = document.getElementById(gender + 'ViewerContainer');

    if (!canvas || !container) {
        console.error(`[${gender}] Canvas ou container non trouvé`);
        return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x2d1f3d);

    const camera = new THREE.PerspectiveCamera(30, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(0, 1.2, 3.5);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Lumières
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1);
    dirLight.position.set(2, 3, 2);
    dirLight.castShadow = true;
    scene.add(dirLight);

    // Sol
    const floor = new THREE.Mesh(
        new THREE.CircleGeometry(2, 32),
        new THREE.MeshStandardMaterial({ color: 0x3d2f4d, transparent: true, opacity: 0.5 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Contrôles
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1, 0);
    controls.enableDamping = true;
    controls.autoRotate = false;

    // Stocker dans state
    state[gender].scene = scene;
    state[gender].camera = camera;
    state[gender].renderer = renderer;
    state[gender].controls = controls;
    state[gender].clock = new THREE.Clock();

    // Boucle d'animation
    function animate() {
        requestAnimationFrame(animate);

        const s = state[gender];
        const delta = s.clock.getDelta();

        // Mettre à jour le mixer (animations VRMA)
        if (s.mixer) {
            s.mixer.update(delta);
        }

        // Mettre à jour le VRM (expressions, lookAt, etc.)
        if (s.vrm) {
            s.vrm.update(delta);
        }

        controls.update();
        renderer.render(scene, camera);
    }
    animate();

    // Redimensionnement
    window.addEventListener('resize', () => {
        const w = container.clientWidth;
        const h = container.clientHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
    });

    // Charger l'avatar par défaut si sauvegardé
    if (state[gender].avatar) {
        loadVRM(gender, state[gender].avatar);
    }
}

// ========================================
// UI HELPERS
// ========================================

function updateVrmaCurrentLabel(gender, text) {
    const label = document.getElementById(gender + 'VrmaCurrent');
    if (label) {
        label.textContent = text;
    }
}

function populateAvatarSelects() {
    const mSel = document.getElementById('maleAvatarSelect');
    const fSel = document.getElementById('femaleAvatarSelect');

    if (mSel) {
        mSel.innerHTML = '<option value="">-- Choisir un avatar --</option>';
        MALE_MODELS.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m.url;
            opt.textContent = m.label;
            mSel.appendChild(opt);
        });
        if (state.male.avatar && !state.male.avatar.startsWith('blob')) {
            mSel.value = state.male.avatar;
        }
    }

    if (fSel) {
        fSel.innerHTML = '<option value="">-- Choisir une avatar --</option>';
        FEMALE_MODELS.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m.url;
            opt.textContent = m.label;
            fSel.appendChild(opt);
        });
        if (state.female.avatar && !state.female.avatar.startsWith('blob')) {
            fSel.value = state.female.avatar;
        }
    }
}

function populateVrmaSelects() {
    ['male', 'female'].forEach(gender => {
        const sel = document.getElementById(gender + 'VrmaSelect');
        if (sel) {
            sel.innerHTML = '<option value="">🎬 Choisir animation...</option>';
            VRMA_ANIMATIONS.forEach(a => {
                const opt = document.createElement('option');
                opt.value = a.url;
                opt.textContent = a.label;
                opt.dataset.name = a.label;
                sel.appendChild(opt);
            });
        }
    });
}

function updateUI() {
    ['male', 'female'].forEach(gender => {
        const xp = state[gender].xp;
        const level = Math.floor(xp / 100) + 1;

        const levelBadge = document.getElementById(gender + 'LevelBadge');
        const xpText = document.getElementById(gender + 'XpText');
        const progressFill = document.getElementById(gender + 'ProgressFill');
        const firstName = document.getElementById(gender + 'FirstName');
        const lastName = document.getElementById(gender + 'LastName');

        if (levelBadge) levelBadge.textContent = `Niv. ${level}`;
        if (xpText) xpText.textContent = `${xp % 100} / 100 XP`;
        if (progressFill) progressFill.style.width = `${xp % 100}%`;
        if (firstName) firstName.value = state[gender].firstName;
        if (lastName) lastName.value = state[gender].lastName;
    });
}

function calculateLoveScore() {
    const maleLevel = Math.floor(state.male.xp / 100) + 1;
    const femaleLevel = Math.floor(state.female.xp / 100) + 1;
    const score = Math.min(Math.round((maleLevel + femaleLevel) / 2 * 10), 100);

    const loveScore = document.getElementById('loveScore');
    const scoreCircle = document.getElementById('scoreCircle');
    const compatText = document.getElementById('compatibilityText');

    if (loveScore) loveScore.textContent = score;
    if (scoreCircle) {
        scoreCircle.style.strokeDashoffset = (2 * Math.PI * 45) * (1 - score / 100);
    }

    let text = "Choisissez vos avatars";
    if (score >= 90) text = "💕 Âmes sœurs ! 💕";
    else if (score >= 60) text = "💗 Bonne entente !";
    else if (score > 0) text = "💔 À développer...";

    if (compatText) compatText.textContent = text;
}

// ========================================
// EVENT LISTENERS
// ========================================

function setupEventListeners() {
    // Sélection d'avatar
    document.getElementById('maleAvatarSelect')?.addEventListener('change', async (e) => {
        if (e.target.value) {
            stopVRMA('male');
            await loadVRM('male', e.target.value);
        }
    });

    document.getElementById('femaleAvatarSelect')?.addEventListener('change', async (e) => {
        if (e.target.value) {
            stopVRMA('female');
            await loadVRM('female', e.target.value);
        }
    });

    // Sélection d'animation VRMA
    document.getElementById('maleVrmaSelect')?.addEventListener('change', async (e) => {
        if (e.target.value) {
            const name = e.target.selectedOptions[0]?.dataset.name || 'Animation';
            await loadVRMAClip('male', e.target.value, name);
        }
    });

    document.getElementById('femaleVrmaSelect')?.addEventListener('change', async (e) => {
        if (e.target.value) {
            const name = e.target.selectedOptions[0]?.dataset.name || 'Animation';
            await loadVRMAClip('female', e.target.value, name);
        }
    });

    // Inputs noms
    ['male', 'female'].forEach(g => {
        document.getElementById(g + 'FirstName')?.addEventListener('input', (e) => {
            state[g].firstName = e.target.value;
            saveToLocalStorage();
        });
        document.getElementById(g + 'LastName')?.addEventListener('input', (e) => {
            state[g].lastName = e.target.value;
            saveToLocalStorage();
        });
    });

    // Toggle loader method
    document.querySelectorAll('input[name="loadMethod"]').forEach(r => {
        r.addEventListener('change', (e) => {
            const manual = document.getElementById('manualLoader');
            if (manual) {
                manual.style.display = e.target.value === 'manual' ? 'block' : 'none';
            }
            if (e.target.value === 'auto') {
                populateAvatarSelects();
            }
        });
    });

    // Inputs dossiers (mode manuel)
    document.getElementById('boyFolderInput')?.addEventListener('change', (e) => handleFolder(e, 'male'));
    document.getElementById('girlFolderInput')?.addEventListener('change', (e) => handleFolder(e, 'female'));
}

function handleFolder(e, gender) {
    const files = Array.from(e.target.files).filter(f => f.name.endsWith('.vrm'));
    const select = document.getElementById(gender + 'AvatarSelect');

    if (select) {
        select.innerHTML = '<option value="">-- Dossier chargé --</option>';
        files.forEach(f => {
            const opt = document.createElement('option');
            opt.value = URL.createObjectURL(f);
            opt.textContent = f.name.replace('.vrm', '');
            select.appendChild(opt);
        });
    }
}

// ========================================
// STORAGE
// ========================================

function saveToLocalStorage() {
    try {
        localStorage.setItem('paysDamour', JSON.stringify({
            male: {
                firstName: state.male.firstName,
                lastName: state.male.lastName,
                xp: state.male.xp,
                avatar: state.male.avatar
            },
            female: {
                firstName: state.female.firstName,
                lastName: state.female.lastName,
                xp: state.female.xp,
                avatar: state.female.avatar
            }
        }));
    } catch (e) {
        console.error('Erreur sauvegarde localStorage:', e);
    }
}

function loadFromLocalStorage() {
    try {
        const data = JSON.parse(localStorage.getItem('paysDamour'));
        if (data) {
            if (data.male) {
                state.male.firstName = data.male.firstName || '';
                state.male.lastName = data.male.lastName || '';
                state.male.xp = data.male.xp || 0;
                state.male.avatar = data.male.avatar || '';
            }
            if (data.female) {
                state.female.firstName = data.female.firstName || '';
                state.female.lastName = data.female.lastName || '';
                state.female.xp = data.female.xp || 0;
                state.female.avatar = data.female.avatar || '';
            }
        }
    } catch (e) {
        console.error('Erreur chargement localStorage:', e);
    }
}