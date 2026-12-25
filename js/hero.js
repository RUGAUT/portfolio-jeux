/*
 * Hero 3D : un couloir inondé inspiré de SANKOFA.
 * La souris porte la lampe, le défilement avance et ouvre la porte.
 * Script classique (pas un module) pour que la page marche aussi en ouvrant index.html directement.
 */
(async function () {
    const racine = new URL('..', document.currentScript.src).href;
    const hero = document.getElementById('accueil');
    const canvas = document.getElementById('scene');
    const texte = hero.querySelector('.accueil-texte');
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const economie = navigator.connection && navigator.connection.saveData;

    function imageFixe() {
        hero.classList.add('sans-3d');
        texte.style.opacity = texte.style.visibility = '';
    }

    if (calme || economie) return imageFixe();

    let THREE, Reflector;
    try {
        THREE = await import('three');
        ({ Reflector } = await import('three/addons/objects/Reflector.js'));
    } catch (e) {
        return imageFixe();
    }

    const mobile = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' });
    } catch (e) {
        return imageFixe();
    }

    let dpr = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5);
    renderer.setPixelRatio(dpr);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    const FOND = 0x0b0705;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(FOND);
    scene.fog = new THREE.FogExp2(FOND, 0.05);
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 60);

    /* ---------- Matières ---------- */

    // Hasard reproductible : le couloir est le même à chaque visite.
    let graine = 7;
    const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);

    // Une plaque peinte à la main : grain, coulures, rayures, et des rivets si elle est vissée au mur.
    function plaque(base, sale, { rivets = false, usure = 0.5 } = {}) {
        const t = 512;
        const c = document.createElement('canvas');
        c.width = c.height = t;
        const g = c.getContext('2d');
        g.fillStyle = base;
        g.fillRect(0, 0, t, t);
        for (let i = 0; i < 26; i++) {
            const x = hasard() * t, y = hasard() * t, r = 60 + hasard() * 150;
            const d = g.createRadialGradient(x, y, 0, x, y, r);
            d.addColorStop(0, sale);
            d.addColorStop(1, 'transparent');
            g.globalAlpha = hasard() * usure * 0.45;
            g.fillStyle = d;
            g.fillRect(x - r, y - r, r * 2, r * 2);
        }
        for (let i = 0; i < 46; i++) {
            const x = hasard() * t, l = 60 + hasard() * 330;
            const d = g.createLinearGradient(0, 0, 0, l);
            d.addColorStop(0, sale);
            d.addColorStop(1, 'transparent');
            g.globalAlpha = hasard() * usure * 0.8;
            g.fillStyle = d;
            g.fillRect(x, 0, 1 + hasard() * 5, l);
        }
        for (let i = 0; i < 40; i++) {
            const x = hasard() * t, y = hasard() * t;
            g.globalAlpha = 0.05 + hasard() * 0.16;
            g.strokeStyle = hasard() > 0.5 ? '#fff' : '#000';
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + (hasard() - 0.5) * 120, y + (hasard() - 0.5) * 40);
            g.stroke();
        }
        g.globalAlpha = usure;
        for (const [x0, y0, x1, y1] of [[0, 0, 46, 0], [t, 0, t - 46, 0], [0, 0, 0, 46], [0, t, 0, t - 90]]) {
            const d = g.createLinearGradient(x0, y0, x1, y1);
            d.addColorStop(0, sale);
            d.addColorStop(1, 'transparent');
            g.fillStyle = d;
            g.fillRect(0, 0, t, t);
        }
        if (rivets) {
            g.globalAlpha = 0.75;
            g.lineWidth = 4;
            g.strokeStyle = '#000';
            g.strokeRect(24, 24, t - 48, t - 48);
            g.globalAlpha = 0.25;
            g.lineWidth = 2;
            g.strokeStyle = '#fff';
            g.strokeRect(28, 28, t - 56, t - 56);
            for (const x of [44, t / 2, t - 44]) for (const y of [44, t - 44]) {
                g.globalAlpha = 0.8;
                g.fillStyle = '#000';
                g.beginPath(); g.arc(x, y + 2, 9, 0, 7); g.fill();
                g.fillStyle = base;
                g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
            }
        }
        g.globalAlpha = 1;
        const im = g.getImageData(0, 0, t, t);
        for (let i = 0; i < im.data.length; i += 4) {
            const b = (hasard() - 0.5) * 22;
            im.data[i] += b; im.data[i + 1] += b; im.data[i + 2] += b;
        }
        g.putImageData(im, 0, 0);
        const map = new THREE.CanvasTexture(c);
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8;
        const bumpMap = new THREE.CanvasTexture(c);
        for (const x of [map, bumpMap]) x.wrapS = x.wrapT = THREE.RepeatWrapping;
        return { map, bumpMap, bumpScale: 1.4 };
    }

    // Un petit décor lumineux, seulement pour donner de vrais reflets au métal.
    {
        const studio = new THREE.Scene();
        const plan = (couleur, l, h, x, y, z) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, 0.1), new THREE.MeshBasicMaterial({ color: couleur, side: THREE.DoubleSide }));
            m.position.set(x, y, z);
            m.lookAt(0, 0, 0);
            studio.add(m);
        };
        studio.add(new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), new THREE.MeshBasicMaterial({ color: 0x1a120c, side: THREE.BackSide })));
        plan(new THREE.Color(7, 5.6, 4), 1, 5, -1.6, 5, 0);
        plan(new THREE.Color(7, 5.6, 4), 1, 5, 1.6, 5, 0);
        plan(new THREE.Color(2.6, 0.9, 0.25), 3, 3, -5, 0.5, 2);
        plan(new THREE.Color(2.6, 0.9, 0.25), 3, 3, 5, 0.5, 2);
        plan(new THREE.Color(0.5, 0.75, 1.3), 4, 2, 0, 1, 5);
        const pm = new THREE.PMREMGenerator(renderer);
        scene.environment = pm.fromScene(studio, 0.03).texture;
        scene.environmentIntensity = 0.5;
        pm.dispose();
    }

    const std = (o) => new THREE.MeshStandardMaterial(o);
    const pierre = std({ ...plaque('#a08c70', '#21150c', { rivets: true, usure: 0.6 }), roughness: 0.78, metalness: 0.15 });
    const pierrePorte = std({ ...plaque('#9c8767', '#2a1b0f', { usure: 0.45 }), roughness: 0.6, metalness: 0.35 });
    const rouille = std({ ...plaque('#7a3417', '#170a05', { rivets: true, usure: 0.65 }), roughness: 0.55, metalness: 0.35 });
    const tuyauterie = std({ ...plaque('#6d3a20', '#160b06', { usure: 0.6 }), roughness: 0.42, metalness: 0.6 });
    const acier = std({ ...plaque('#2b2520', '#080504', { usure: 0.7 }), roughness: 0.5, metalness: 0.6 });
    const tissu = std({ color: 0xb09a78, roughness: 0.92 });
    const joint = std({ color: 0x3a2f26, roughness: 0.6, metalness: 0.5 });
    const laiton = std({ color: 0xc98d35, roughness: 0.26, metalness: 1 });
    const neon = new THREE.MeshBasicMaterial({ color: 0xfff1d6 });

    const boite = new THREE.BoxGeometry(1, 1, 1);
    function pave(mat, l, h, p, x, y, z, parent = scene) {
        const m = new THREE.Mesh(boite, mat);
        m.scale.set(l, h, p);
        m.position.set(x, y, z);
        parent.add(m);
        return m;
    }

    // Un halo doux autour des lampes.
    const rond = document.createElement('canvas');
    rond.width = rond.height = 64;
    {
        const g = rond.getContext('2d');
        const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        d.addColorStop(0, 'rgba(255,255,255,1)');
        d.addColorStop(0.35, 'rgba(255,255,255,.3)');
        d.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = d;
        g.fillRect(0, 0, 64, 64);
    }
    const flou = new THREE.CanvasTexture(rond);
    function halo(couleur, taille, force, x, y, z, parent = scene) {
        const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: flou, color: couleur, opacity: force, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
        h.scale.setScalar(taille);
        h.position.set(x, y, z);
        parent.add(h);
        return h;
    }

    // Une combinaison suspendue ; elle regarde vers le couloir.
    function combinaison(x, z, face) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = face * Math.PI / 2 - face * 0.5;
        scene.add(g);
        const mettre = (geo, mat, px, py, pz, ech) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(px, py, pz);
            if (ech) m.scale.set(...ech);
            g.add(m);
            return m;
        };
        const anneau = (r, px, py, mat = joint) => { mettre(new THREE.TorusGeometry(r, 0.022, 10, 28), mat, px, py, 0).rotation.x = Math.PI / 2; };
        mettre(new THREE.SphereGeometry(0.21, 28, 20), tissu, 0, 2.08, 0);
        mettre(new THREE.SphereGeometry(0.17, 28, 20), laiton, 0, 2.08, 0.075, [1, 0.82, 0.95]);
        mettre(new THREE.TorusGeometry(0.165, 0.018, 10, 32), joint, 0, 2.08, 0.115, [1, 0.84, 1]);
        anneau(0.17, 0, 1.87, laiton);
        mettre(new THREE.CapsuleGeometry(0.23, 0.42, 8, 20), tissu, 0, 1.5, 0, [1.12, 1, 0.8]);
        mettre(new THREE.BoxGeometry(0.44, 0.62, 0.2), joint, 0, 1.55, -0.24);
        mettre(new THREE.BoxGeometry(0.26, 0.17, 0.09), joint, 0, 1.6, 0.2);
        mettre(new THREE.BoxGeometry(0.05, 0.03, 0.02), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.3, 0.3) }), -0.06, 1.63, 0.25);
        anneau(0.235, 0, 1.2);
        for (const c of [-1, 1]) {
            mettre(new THREE.CapsuleGeometry(0.085, 0.3, 6, 14), tissu, c * 0.33, 1.6, 0).rotation.z = c * 0.16;
            mettre(new THREE.CapsuleGeometry(0.075, 0.28, 6, 14), tissu, c * 0.38, 1.2, 0.03).rotation.z = c * 0.05;
            anneau(0.088, c * 0.36, 1.4);
            anneau(0.08, c * 0.39, 1.03, laiton);
            mettre(new THREE.SphereGeometry(0.075, 14, 12), joint, c * 0.39, 0.95, 0.03, [0.9, 1.25, 0.8]);
            mettre(new THREE.CapsuleGeometry(0.11, 0.34, 6, 14), tissu, c * 0.13, 0.92, 0);
            mettre(new THREE.CapsuleGeometry(0.1, 0.34, 6, 14), tissu, c * 0.13, 0.45, 0);
            anneau(0.115, c * 0.13, 0.68);
        }
    }

    /* ---------- Le couloir ---------- */

    const DEMI = 2.7, HAUT = 3.7, FIN = -11, PAS = 2.75;

    pave(acier, DEMI * 2 + 1, 0.2, 24, 0, HAUT + 0.1, FIN + 11);
    for (const cote of [-1, 1]) {
        const x = cote * (DEMI + 0.15);
        for (let i = 0; i < 8; i++) {
            const z = FIN + PAS * (i + 0.5);
            const niche = i === 1 || i === 3;
            if (niche) {
                // une niche éclairée, avec une combinaison suspendue
                pave(rouille, 0.1, 2.9, PAS, cote * (DEMI + 1.1), 1.45, z);
                pave(acier, 1.1, 0.25, PAS, cote * (DEMI + 0.55), 2.95, z);
                pave(pierre, 1.1, 2.9, 0.12, cote * (DEMI + 0.55), 1.45, z - PAS / 2 + 0.2);
                pave(pierre, 1.1, 2.9, 0.12, cote * (DEMI + 0.55), 1.45, z + PAS / 2 - 0.2);
                const xs = cote * (DEMI + 0.6);
                combinaison(xs, z, -cote);
                pave(neon, 0.5, 0.03, 0.08, xs, 2.8, z);
                pave(acier, 0.3, HAUT - 3, PAS, x, 3 + (HAUT - 3) / 2, z);
            } else {
                pave(pierre, 0.3, 1.9, PAS - 0.35, x, 2.05, z);
                pave(rouille, 0.36, 1.0, PAS - 0.35, x, 0.5, z);
                pave(laiton, 0.38, 0.03, PAS - 0.35, x, 1.06, z);
                pave(acier, 0.3, HAUT - 3, PAS, x, 3 + (HAUT - 3) / 2, z);
            }
            pave(acier, 0.5, HAUT, 0.3, x - cote * 0.05, HAUT / 2, FIN + PAS * i);
            const biais = pave(acier, 0.22, 1.1, 0.3, cote * (DEMI - 0.35), HAUT - 0.35, FIN + PAS * i);
            biais.rotation.z = cote * 0.85;
        }
        for (const [y, r, ox] of [[3.1, 0.13, 0.28], [3.38, 0.08, 0.5]]) {
            const tuyau = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 22, 20), tuyauterie);
            tuyau.rotation.x = Math.PI / 2;
            tuyau.position.set(cote * (DEMI - ox), y, FIN + 11);
            scene.add(tuyau);
            for (let i = 0; i < 8; i++) {
                const bague = new THREE.Mesh(new THREE.TorusGeometry(r + 0.012, 0.02, 8, 24), i % 3 ? joint : laiton);
                bague.position.set(cote * (DEMI - ox), y, FIN + PAS * i + 0.9);
                scene.add(bague);
            }
        }
    }

    const plafonniers = [];
    for (let i = 0; i < 4; i++) {
        const mat = neon.clone();
        const z = FIN + 2.2 + i * 4;
        for (const x of [-0.8, 0.8]) pave(mat, 0.26, 0.04, 1.3, x, HAUT - 0.03, z);
        const l = new THREE.PointLight(0xffd9a0, 16, 9, 1.8);
        l.position.set(0, HAUT - 0.4, z);
        scene.add(l);
        const h = halo(0xffd9a0, 3.4, 0.2, 0, HAUT - 0.25, z);
        // elles s'allument l'une après l'autre, de l'entrée vers la porte
        plafonniers.push({ mat, l, h, force: 11, panne: i === 1, depart: 0.5 + (3 - i) * 0.45 });
    }
    for (const i of [1, 3]) {
        for (const cote of [-1, 1]) {
            const l = new THREE.PointLight(0xff8a3c, 5, 5, 1.7);
            l.position.set(cote * (DEMI + 0.25), 2.5, FIN + PAS * (i + 0.5));
            scene.add(l);
        }
    }
    scene.add(new THREE.HemisphereLight(0x8a6a4a, 0x0c1614, 0.4));

    /* ---------- La porte ---------- */

    const RAYON = 1.4, YP = 1.5;
    const mur = new THREE.Shape();
    mur.moveTo(-DEMI - 0.4, -0.3);
    mur.lineTo(DEMI + 0.4, -0.3);
    mur.lineTo(DEMI + 0.4, HAUT + 0.2);
    mur.lineTo(-DEMI - 0.4, HAUT + 0.2);
    const trou = new THREE.Path();
    trou.absarc(0, YP, RAYON, 0, Math.PI * 2, true);
    mur.holes.push(trou);
    const murFond = new THREE.Mesh(new THREE.ExtrudeGeometry(mur, { depth: 0.35, bevelEnabled: false, curveSegments: 48 }), acier);
    murFond.position.z = FIN - 0.35;
    scene.add(murFond);

    const cadre = new THREE.Mesh(new THREE.TorusGeometry(RAYON + 0.06, 0.09, 14, 72), laiton);
    cadre.position.set(0, YP, FIN + 0.02);
    scene.add(cadre);

    const porte = new THREE.Group();
    porte.position.set(0, YP, FIN - 0.5);
    scene.add(porte);
    const disque = new THREE.Mesh(new THREE.CylinderGeometry(RAYON + 0.05, RAYON + 0.05, 0.25, 72), pierrePorte);
    disque.rotation.x = Math.PI / 2;
    porte.add(disque);
    const roue = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.04, 12, 64), laiton);
    roue.position.z = 0.16;
    porte.add(roue);
    pave(laiton, 1.8, 0.06, 0.05, 0, 0, 0.16, porte);
    pave(laiton, 0.06, 1.8, 0.05, 0, 0, 0.16, porte);
    for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 24), laiton);
        b.rotation.x = Math.PI / 2;
        b.position.set(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0.18);
        porte.add(b);
    }
    // Une frise de triangles gravée au bord, comme les motifs de la station.
    for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const tri = new THREE.Mesh(new THREE.CircleGeometry(0.062, 3), i % 2 ? laiton : joint);
        tri.position.set(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0.128);
        tri.rotation.z = a;
        porte.add(tri);
    }
    for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * Math.PI * 2;
        const boulon = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6), joint);
        boulon.rotation.x = Math.PI / 2;
        boulon.position.set(Math.cos(a) * (RAYON + 0.27), YP + Math.sin(a) * (RAYON + 0.27), FIN + 0.03);
        scene.add(boulon);
    }

    // Derrière la porte : la galerie de SANKOFA (ou une lueur orange si l'image ne se charge pas).
    const lueur = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 5.4), new THREE.MeshBasicMaterial({ color: 0xc05a20, fog: false }));
    lueur.position.set(0, YP + 0.1, FIN - 2.6);
    scene.add(lueur);
    const soleil = new THREE.PointLight(0xff7a2a, 0, 16, 1.2);
    if (location.protocol !== 'file:') {
        new THREE.TextureLoader().load(racine + 'images/sankofa-galerie.webp', (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            lueur.material.map = tex;
            lueur.material.color.set(0xffffff);
            lueur.material.toneMapped = false;
            lueur.material.needsUpdate = true;
            soleil.color.set(0x7d9cff);
        });
    }
    soleil.position.set(0, YP, FIN + 0.6);
    scene.add(soleil);

    // Le panneau, comme ceux de la station.
    {
        const c = document.createElement('canvas');
        c.width = 1024;
        c.height = 160;
        const g = c.getContext('2d');
        g.fillStyle = '#1d1712';
        g.fillRect(0, 0, 1024, 160);
        g.strokeStyle = '#8c7a5e';
        g.lineWidth = 6;
        g.strokeRect(6, 6, 1012, 148);
        g.fillStyle = '#f3e6cc';
        g.textBaseline = 'middle';
        g.font = '600 62px Archivo, Arial, sans-serif';
        g.fillText('1.01', 150, 84);
        g.fillRect(330, 40, 5, 80);
        g.font = '800 92px Archivo, Arial, sans-serif';
        g.fillText(document.documentElement.lang === 'en' ? 'PROJECTS' : 'PROJETS', 385, 86);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        const p = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.273), new THREE.MeshBasicMaterial({ map: t, fog: false }));
        p.position.set(0, YP + RAYON + 0.4, FIN + 0.04);
        scene.add(p);
    }

    /* ---------- L'eau ---------- */

    const eau = new Reflector(new THREE.PlaneGeometry(DEMI * 2 + 2.2, 24), {
        textureWidth: mobile ? 384 : 768,
        textureHeight: mobile ? 384 : 768,
        clipBias: 0.003,
        multisample: 0,
        shader: {
            uniforms: {
                color: { value: null },
                tDiffuse: { value: null },
                textureMatrix: { value: null },
                temps: { value: 0 },
                onde: { value: new THREE.Vector3(0, 0, -10) }
            },
            vertexShader: `
                uniform mat4 textureMatrix;
                varying vec4 vUv4;
                varying vec3 vMonde;
                void main() {
                    vUv4 = textureMatrix * vec4(position, 1.0);
                    vMonde = (modelMatrix * vec4(position, 1.0)).xyz;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: `
                uniform sampler2D tDiffuse;
                uniform float temps;
                uniform vec3 onde; // x, z du centre, puis moment du départ
                varying vec4 vUv4;
                varying vec3 vMonde;
                void main() {
                    vec2 p = vMonde.xz;
                    vec2 v = vec2(
                        sin(p.y * 5.0 + temps * 1.1 + sin(p.x * 3.0)) + 0.6 * sin(p.x * 9.0 - temps * 1.6),
                        cos(p.x * 4.0 - temps * 0.9 + sin(p.y * 2.3)) + 0.6 * cos(p.y * 11.0 + temps * 1.4)
                    ) * 0.0045;
                    vec2 d = p - onde.xy;
                    float r = length(d), age = temps - onde.z;
                    float front = exp(-pow((r - age * 1.5) * 3.0, 2.0)) * exp(-age * 0.9);
                    v += normalize(d + 1e-4) * front * sin(r * 22.0 - age * 26.0) * 0.03;
                    vec3 reflet = texture2D(tDiffuse, vUv4.xy / vUv4.w + v).rgb;
                    vec3 vue = normalize(cameraPosition - vMonde);
                    float f = 0.32 + 0.6 * pow(1.0 - clamp(vue.y, 0.0, 1.0), 2.5);
                    vec3 fond = vec3(0.012, 0.022, 0.019);
                    gl_FragColor = vec4(mix(fond, reflet, f), 1.0);
                    #include <tonemapping_fragment>
                    #include <colorspace_fragment>
                }`
        }
    });
    // Le reflet n'est recalculé qu'une image sur deux : les vagues cachent la différence.
    const refleter = eau.onBeforeRender;
    let tour = 0;
    eau.onBeforeRender = function (...a) { if (tour++ % 2 === 0) refleter.apply(this, a); };
    eau.rotation.x = -Math.PI / 2;
    eau.position.set(0, 0.04, FIN + 11);
    scene.add(eau);

    // Deux lanternes qui flottent.
    const lanternes = [[-1.15, -3.4], [1.0, -0.6]].map(([x, z], i) => {
        const g = new THREE.Group();
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.08, 24), rouille);
        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.08, 18, 14), new THREE.MeshBasicMaterial({ color: 0xffb866, toneMapped: false }));
        globe.position.y = 0.09;
        const l = new THREE.PointLight(0xff9a40, 3.2, 4, 1.8);
        l.position.y = 0.3;
        halo(0xff9a40, 0.9, 0.55, 0, 0.1, 0, g);
        g.add(base, globe, l);
        g.position.set(x, 0.08, z);
        scene.add(g);
        return { g, x, z, l, phase: i * 2.4 };
    });

    // Poussière dans le faisceau.
    const N = mobile ? 90 : 220;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
        pos[i * 3] = (hasard() - 0.5) * DEMI * 2;
        pos[i * 3 + 1] = 0.3 + hasard() * 3;
        pos[i * 3 + 2] = FIN + hasard() * 17;
    }
    const grains = new THREE.BufferGeometry();
    grains.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const poussiere = new THREE.Points(grains, new THREE.PointsMaterial({ map: flou, color: 0xe8c896, size: 0.04, transparent: true, opacity: 0.55, depthWrite: false }));
    scene.add(poussiere);

    // Une goutte tombe d'un tuyau de temps en temps et ride l'eau.
    const goutte = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), new THREE.MeshBasicMaterial({ color: 0xdfe8e4 }));
    goutte.scale.y = 3;
    goutte.visible = false;
    scene.add(goutte);
    let prochaine = 3, chute = 0;

    /* ---------- La lampe torche ---------- */

    const torche = new THREE.SpotLight(0xfff0d8, 60, 22, 0.32, 0.65, 1.4);
    scene.add(torche, torche.target);

    const vise = { x: 0, y: 0 }, lisse = { x: 0, y: 0 };
    if (matchMedia('(hover: hover)').matches) {
        addEventListener('pointermove', (e) => {
            vise.x = (e.clientX / innerWidth) * 2 - 1;
            vise.y = (e.clientY / innerHeight) * 2 - 1;
        }, { passive: true });
    }

    const rayon = new THREE.Raycaster();
    const temps = new THREE.Clock();
    let t = 0;
    hero.addEventListener('pointerdown', (e) => {
        const r = canvas.getBoundingClientRect();
        rayon.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1 }, camera);
        const touche = rayon.intersectObject(eau)[0];
        if (touche) eau.material.uniforms.onde.value.set(touche.point.x, touche.point.z, t);
    });

    /* ---------- Boucle ---------- */

    function taille() {
        const l = canvas.clientWidth, h = canvas.clientHeight;
        renderer.setSize(l, h, false);
        camera.aspect = l / h;
        // en portrait, on élargit pour garder la porte entière
        camera.fov = l / h < 0.8 ? 64 : 50;
        camera.updateProjectionMatrix();
    }
    addEventListener('resize', taille);
    taille();

    const adoucir = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

    function image(dt) {
        t += dt;
        const course = hero.offsetHeight - innerHeight;
        const p = course > 0 ? Math.min(1, Math.max(0, scrollY / course)) : 0;
        const k = 1 - Math.exp(-dt * 4);
        lisse.x += (vise.x - lisse.x) * k;
        lisse.y += (vise.y - lisse.y) * k;

        const avance = adoucir(0, 1, p);
        camera.position.set(lisse.x * 0.22 * (1 - avance), 1.62 + Math.sin(t * 0.7) * 0.015, 3.4 - avance * 11.2 + 1.3 * Math.exp(-t * 1.1) * (1 - avance));
        camera.lookAt(lisse.x * 0.7 * (1 - avance), 1.28 + avance * 0.22 - lisse.y * 0.2, FIN);

        torche.position.set(camera.position.x + 0.25, camera.position.y - 0.25, camera.position.z);
        torche.target.position.set(lisse.x * 3.4, 1.5 - lisse.y * 1.7, camera.position.z - 9);

        // la porte tourne, puis roule sur le côté
        const deverrouille = adoucir(0.12, 0.45, p), ouvre = adoucir(0.42, 0.85, p);
        porte.position.x = ouvre * (RAYON * 2 + 0.3);
        porte.rotation.z = -deverrouille * Math.PI / 2 - ouvre * 2.1;
        soleil.intensity = ouvre * 22;
        texte.style.opacity = 1 - adoucir(0.15, 0.5, p);
        texte.style.visibility = p > 0.5 ? 'hidden' : '';

        for (const a of plafonniers) {
            let v = 1;
            if (a.panne) v = Math.sin(t * 1.3) + Math.sin(t * 3.7) > 1.25 ? 0.25 + 0.5 * Math.abs(Math.sin(t * 19)) : 1;
            const age = t - a.depart;
            if (age < 0) v = 0;
            else if (age < 0.5) v *= Math.sin(age * 55) > 0 ? 0.9 : 0.12;
            a.l.intensity = a.force * v;
            a.h.material.opacity = 0.2 * v;
            a.mat.color.setRGB(0.04 + 3 * v, 0.035 + 2.6 * v, 0.03 + 2 * v);
        }
        for (const l of lanternes) {
            l.g.position.set(l.x + Math.sin(t * 0.25 + l.phase) * 0.18, 0.07 + Math.sin(t * 1.1 + l.phase) * 0.015, l.z);
            l.g.rotation.z = Math.sin(t * 0.9 + l.phase) * 0.07;
        }
        if (!goutte.visible && t > prochaine) {
            goutte.visible = true;
            chute = 0;
            goutte.position.set((Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 1.6), 3, -6 + Math.random() * 6);
        }
        if (goutte.visible) {
            chute += dt * 9.8;
            goutte.position.y -= chute * dt;
            if (goutte.position.y < 0.05) {
                goutte.visible = false;
                prochaine = t + 2.5 + Math.random() * 3;
                eau.material.uniforms.onde.value.set(goutte.position.x, goutte.position.z, t);
            }
        }
        poussiere.position.set(Math.sin(t * 0.12) * 0.3, Math.sin(t * 0.2) * 0.12, 0);
        eau.material.uniforms.temps.value = t;
        renderer.render(scene, camera);
    }

    // Si l'appareil peine, on baisse la netteté ; s'il peine encore, on garde l'image fixe.
    let visible = true, cumul = 0, compte = 0, baisses = 0, enCours = false;
    function boucle() {
        if (!visible || document.hidden) { enCours = false; return; }
        requestAnimationFrame(boucle);
        const brut = temps.getDelta();
        image(Math.min(brut, 0.05));
        if (brut < 0.5) { cumul += brut; compte++; }
        if (compte === 60) {
            const moyenne = cumul / compte;
            cumul = compte = 0;
            if (moyenne > 0.036) {
                if (++baisses <= 2) {
                    dpr *= 0.7;
                    renderer.setPixelRatio(dpr);
                    taille();
                } else if (moyenne > 0.07) {
                    visible = false;
                    observateur.disconnect();
                    imageFixe();
                }
            }
        }
    }
    function lancer() {
        if (enCours || !visible || document.hidden) return;
        enCours = true;
        temps.getDelta();
        requestAnimationFrame(boucle);
    }
    const observateur = new IntersectionObserver(([e]) => { visible = e.isIntersecting; lancer(); });
    observateur.observe(hero);
    document.addEventListener('visibilitychange', lancer);
    canvas.addEventListener('webglcontextlost', () => { visible = false; observateur.disconnect(); imageFixe(); });

    image(0);
    hero.classList.add('avec-3d');
    lancer();
})();
