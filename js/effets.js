// Animations des sections, sous l'accueil 3D.
// Rien n'est caché si le visiteur a demandé moins d'animations, ou si ce script ne se charge pas.
(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const racine = document.documentElement;
    racine.classList.add('effets');
    const tous = (s, d = document) => [...d.querySelectorAll(s)];
    const doux = 'cubic-bezier(.16, 1, .3, 1)';

    /* ---------- Apparitions ---------- */

    // Titres : chaque mot monte derrière un cache
    tous('main h2, .contact h2').forEach((titre) => {
        [...titre.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).forEach((n) => {
            const morceaux = n.data.trim().split(/\s+/).flatMap((mot, i) => {
                const cache = document.createElement('span');
                cache.className = 'mot';
                cache.append(Object.assign(document.createElement('span'), { textContent: mot }));
                return i ? [' ', cache] : [cache];
            });
            n.replaceWith(...morceaux);
        });
        titre.dataset.effet = 'titre';
    });

    const monte = '.projet .accroche, .fiche, .intro, .technique > h3, .technique > h4, .technique li, .projet .boutons, .jeu > h3, '
        + '.captures > button, .autres li, .profil .pile p, .postes li, .outils dt, .outils dd, .contact p, .contact .mail, .reseaux';
    tous(monte).forEach((e) => { e.dataset.effet = 'monte'; });
    tous('.projet .video').forEach((e) => { e.dataset.effet = 'iris'; });
    tous('.ecrans > button').forEach((e) => { e.dataset.effet = 'ecran'; });
    tous('.galerie figure').forEach((e) => { e.dataset.effet = 'tirage'; });

    const jouer = {
        titre(e) {
            tous('.mot > span', e).forEach((m, i) => m.animate(
                [{ transform: 'translateY(115%) rotate(4deg)' }, { transform: 'none' }],
                { duration: 950, delay: i * 80, easing: doux, fill: 'backwards' }));
        },
        monte(e, i) {
            e.animate([{ opacity: 0, transform: 'translateY(32px)' }, { opacity: 1, transform: 'none' }],
                { duration: 750, delay: i * 75, easing: doux, fill: 'backwards' });
        },
        // Comme la porte ronde de l'accueil
        iris(e) {
            e.animate([{ clipPath: 'circle(6% at 50% 50%)' }, { clipPath: 'circle(76% at 50% 50%)' }],
                { duration: 1300, easing: 'cubic-bezier(.65, 0, .2, 1)', fill: 'backwards' });
            e.querySelector('img')?.animate([{ transform: 'scale(1.35) rotate(-3deg)' }, { transform: 'none' }],
                { duration: 1600, easing: doux });
            e.querySelector('span')?.animate([{ opacity: 0, transform: 'translateX(-20px)' }, { opacity: 1, transform: 'none' }],
                { duration: 600, delay: 900, easing: doux, fill: 'backwards' });
        },
        ecran(e, i) {
            e.animate([{ opacity: 0, transform: `translateY(140px) rotate(${(i - 2) * 5}deg)` }, { opacity: 1, transform: 'none' }],
                { duration: 1100, delay: i * 110, easing: doux, fill: 'backwards' });
        },
        tirage(e, i) {
            e.animate([{ opacity: 0, transform: `translateY(70px) rotate(${i % 2 ? 5 : -5}deg) scale(.92)` }, { opacity: 1, transform: 'none' }],
                { duration: 1000, delay: i * 130, easing: doux, fill: 'backwards' });
        },
    };

    const guetteur = new IntersectionObserver((entrees) => {
        const rangs = new Map();
        entrees.filter((x) => x.isIntersecting).forEach(({ target: e }) => {
            guetteur.unobserve(e);
            const rang = rangs.get(e.parentNode) || 0;
            rangs.set(e.parentNode, rang + 1);
            jouer[e.dataset.effet](e, Math.min(rang, 7));
            delete e.dataset.effet;
        });
    }, { rootMargin: '0px 0px -8% 0px' });
    tous('[data-effet]').forEach((e) => guetteur.observe(e));

    /* ---------- Téléphones de Teranga Skills : ils suivent la souris ---------- */

    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
        tous('.ecrans > button').forEach((e) => {
            e.addEventListener('pointermove', (p) => {
                const r = e.getBoundingClientRect();
                const x = (p.clientX - r.left) / r.width - .5, y = (p.clientY - r.top) / r.height - .5;
                e.style.transform = `perspective(900px) rotateX(${-y * 9}deg) rotateY(${x * 16}deg)`;
            });
            e.addEventListener('pointerleave', () => { e.style.transform = ''; });
        });
    }

    /* ---------- Ambiances : un fond animé par jeu ---------- */

    const TAU = Math.PI * 2;
    const hasard = (a, b) => a + Math.random() * (b - a);
    const boucler = (v, max, marge) => ((v + marge) % (max + marge * 2) + max + marge * 2) % (max + marge * 2) - marge;
    const semer = (n, f) => Array.from({ length: n }, f);
    const grain = () => ({ x: Math.random(), y: Math.random(), z: hasard(.3, 1), p: hasard(0, TAU) });

    // Chaque dessin reçoit le temps (s), la taille, et l'élan du défilement (px/s, lissé)
    const ambiances = {
        // Poussière dans le faisceau d'une lampe
        sankofa: { n: 46, dessin(c, g, t, l, h) {
            c.fillStyle = '#e0a848';
            g.forEach((o) => {
                c.globalAlpha = (.12 + .3 * o.z) * (.55 + .45 * Math.sin(t * .8 + o.p));
                c.beginPath();
                c.arc(boucler(o.x * l + Math.sin(t * .2 + o.p) * 40, l, 10), boucler(o.y * h - t * 9 * o.z, h, 10), .7 + 1.7 * o.z, 0, TAU);
                c.fill();
            });
        } },
        // La houle, plus forte quand on défile vite
        kayfo: { n: 0, dessin(c, g, t, l, h, elan) {
            c.strokeStyle = '#bff3f0';
            for (let i = 0; i < 9; i++) {
                const y0 = h * (i + .5) / 9, a = 9 + i * 2.2 + Math.min(Math.abs(elan) * .012, 26);
                c.globalAlpha = .1 + i * .014;
                c.lineWidth = 1.4 + i * .3;
                c.beginPath();
                for (let x = -20; x <= l + 20; x += 18) {
                    const y = y0 + Math.sin(x * .0062 + t * (.5 + i * .05) + i) * a + Math.sin(x * .015 - t * .7 + i * 2) * a * .35;
                    x < 0 ? c.moveTo(x, y) : c.lineTo(x, y);
                }
                c.stroke();
            }
        } },
        // Les notes de la kora : des ondes qui s'élargissent, dans les trois couleurs du temps
        sella: { n: 7, dessin(c, g, t, l, h) {
            const teintes = ['#ffc44d', '#b98cff', '#6fe0ff'];
            g.forEach((o, i) => {
                const v = (t * .11 + o.p / TAU) % 1, cycle = Math.floor(t * .11 + o.p / TAU);
                const x = ((o.x + cycle * .37) % 1) * l, y = ((o.y + cycle * .61) % 1) * h;
                c.strokeStyle = teintes[i % 3];
                for (let k = 0; k < 3; k++) {
                    const w = v - k * .07;
                    if (w <= 0) continue;
                    c.globalAlpha = .32 * Math.sin(Math.PI * w) * (1 - k * .25);
                    c.lineWidth = 1.6;
                    c.beginPath(); c.arc(x, y, w * (150 + 170 * o.z), 0, TAU); c.stroke();
                }
            });
        } },
        // Des bulles qui remontent
        splash: { n: 34, dessin(c, g, t, l, h, elan) {
            c.strokeStyle = c.fillStyle = '#ffffff';
            g.forEach((o) => {
                const r = 3 + 15 * o.z * o.z;
                const x = o.x * l + Math.sin(t * 1.3 * o.z + o.p) * 16, y = boucler(o.y * h - t * (22 + 52 * o.z), h, 24);
                c.globalAlpha = .1 + .16 * o.z;
                c.lineWidth = 1.4;
                c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
                c.beginPath(); c.arc(x - r * .35, y - r * .35, r * .18, 0, TAU); c.fill();
            });
        } },
        // Losanges et triangles, comme sur un tissu wax
        teranga: { n: 26, dessin(c, g, t, l, h) {
            const teintes = ['#ffbe3d', '#1f9d55', '#e4572e', '#c9a7ff'];
            g.forEach((o, i) => {
                const r = 6 + 15 * o.z;
                c.save();
                c.translate(boucler(o.x * l + t * 7 * o.z, l, 30), boucler(o.y * h - t * 11 * o.z, h, 30));
                c.rotate(o.p + t * .25 * (i % 2 ? 1 : -1));
                c.scale(1, .35 + .65 * Math.abs(Math.cos(t * .6 + o.p)));
                c.globalAlpha = .13 + .17 * o.z;
                c.fillStyle = teintes[i % 4];
                c.beginPath(); c.moveTo(0, -r); c.lineTo(r, 0);
                if (i % 3) c.lineTo(0, r);
                c.lineTo(-r, 0); c.fill();
                c.restore();
            });
        } },
        // Traits de vitesse : on accélère en défilant
        race: { n: 38, dessin(c, g, t, l, h, elan, d) {
            const v = 1 + Math.min(Math.abs(elan) / 420, 5);
            c.fillStyle = '#6b3d06';
            g.forEach((o) => {
                o.x -= d * (.1 + .34 * o.z) * v;
                if (o.x < -.3) { o.x = 1.1; o.y = Math.random(); }
                c.globalAlpha = .1 + .16 * o.z;
                c.fillRect(o.x * l, o.y * h, (50 + 130 * o.z) * (.6 + v * .5), 1 + 2.2 * o.z);
            });
        } },
    };

    const fonds = tous('.projet').map((section) => {
        const nom = Object.keys(ambiances).find((k) => section.classList.contains(k));
        if (!nom) return null;
        const cale = document.createElement('div');
        cale.className = 'ambiance';
        cale.setAttribute('aria-hidden', 'true');
        const toile = document.createElement('canvas');
        cale.append(toile);
        section.prepend(cale);
        // Moitié moins de grains sur un petit écran
        const n = Math.ceil(ambiances[nom].n * (innerWidth < 760 ? .5 : 1));
        return { section, toile, c: toile.getContext('2d'), dessin: ambiances[nom].dessin, grains: semer(n, grain), visible: false };
    }).filter((f) => f && f.c);

    function tailler() {
        fonds.forEach(({ toile }) => { toile.width = toile.clientWidth; toile.height = toile.clientHeight; });
    }
    tailler();
    let attente;
    addEventListener('resize', () => { clearTimeout(attente); attente = setTimeout(tailler, 150); });

    let tourne = false, avant = 0, hauteur = scrollY, elan = 0;
    function boucle(ms) {
        const actifs = fonds.filter((f) => f.visible);
        if (!actifs.length || document.hidden) { tourne = false; return; }
        requestAnimationFrame(boucle);
        const d = (ms - avant) / 1000;
        if (d < .03) return; // 30 images par seconde suffisent pour un fond
        avant = ms;
        const pas = Math.min(d, .1);
        elan += ((scrollY - hauteur) / d - elan) * .12;
        hauteur = scrollY;
        actifs.forEach(({ c, toile, dessin, grains }) => {
            c.globalAlpha = 1;
            c.clearRect(0, 0, toile.width, toile.height);
            dessin(c, grains, ms / 1000, toile.width, toile.height, elan, pas);
        });
    }
    function lancer() {
        if (tourne || document.hidden || !fonds.some((f) => f.visible)) return;
        tourne = true;
        avant = performance.now() - 40;
        hauteur = scrollY;
        requestAnimationFrame(boucle);
    }
    const veilleur = new IntersectionObserver((entrees) => {
        entrees.forEach((x) => { fonds.find((f) => f.section === x.target).visible = x.isIntersecting; });
        lancer();
    });
    fonds.forEach((f) => veilleur.observe(f.section));
    document.addEventListener('visibilitychange', lancer);
})();
