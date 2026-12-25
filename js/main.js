// Menu mobile
const bouton = document.querySelector('.menu-bouton');
const menu = document.getElementById('menu');
function ouvrirMenu(ouvert) {
    menu.classList.toggle('ouvert', ouvert);
    bouton.setAttribute('aria-expanded', ouvert);
    bouton.textContent = ouvert ? bouton.dataset.fermer : 'Menu';
}
bouton.addEventListener('click', () => ouvrirMenu(bouton.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) ouvrirMenu(false); });
addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('ouvert')) { ouvrirMenu(false); bouton.focus(); }
});

// Bandes-annonces : le lecteur YouTube ne se charge qu'au clic.
// En ouvrant le fichier sans serveur, YouTube refuse l'intégration : le lien s'ouvre alors normalement.
document.querySelectorAll('.video').forEach((lien) => {
    lien.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        if (location.protocol === 'file:' && !('fichier' in lien.dataset)) return;
        e.preventDefault();
        // Vidéo hébergée avec le site
        if ('fichier' in lien.dataset) {
            const film = document.createElement('video');
            film.className = 'video';
            film.src = lien.href;
            film.poster = lien.querySelector('img').src;
            film.controls = film.autoplay = film.playsInline = film.muted = true;
            film.setAttribute('aria-label', lien.dataset.titre);
            lien.replaceWith(film);
            film.focus();
            return;
        }
        const cadre = document.createElement('iframe');
        cadre.className = 'video';
        cadre.src = `https://www.youtube-nocookie.com/embed/${lien.dataset.video}?autoplay=1&rel=0`;
        cadre.title = lien.dataset.titre;
        cadre.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
        cadre.referrerPolicy = 'strict-origin-when-cross-origin';
        lien.replaceWith(cadre);
        cadre.focus();
    });
});

// Images en grand
const visionneuse = document.getElementById('visionneuse');
const grande = visionneuse.querySelector('img');
document.querySelectorAll('[data-grand]').forEach((b) => {
    b.addEventListener('click', () => {
        const petite = b.querySelector('img');
        grande.src = petite.src;
        grande.alt = petite.alt;
        visionneuse.showModal();
    });
});
visionneuse.addEventListener('click', () => visionneuse.close());
