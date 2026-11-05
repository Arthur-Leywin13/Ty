import { useCallback, useEffect, useRef, useState } from 'react';

const songs = [
  { title: 'Et si c’était tout', artist: 'Alvé', src: `${import.meta.env.BASE_URL}media/track-1.m4a` },
  { title: 'Let Her Go', artist: 'Passenger', src: `${import.meta.env.BASE_URL}media/track-2.m4a` },
  { title: 'Amour toxic', artist: '', src: `${import.meta.env.BASE_URL}media/track-3.m4a` },
  { title: 'C’est toi', artist: 'Kayson', src: `${import.meta.env.BASE_URL}media/track-4.m4a` },
];

const photos = [
  { src: `${import.meta.env.BASE_URL}media/memory-1.jpg`, caption: 'Cette année, je n’oublie rien. Promis.' },
  { src: `${import.meta.env.BASE_URL}media/memory-2.jpg`, caption: 'Fais un vœu, Rose. Je me charge du reste.' },
];

type Playback = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

function App() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Array<{ x: number; y: number; vx: number; vy: number; size: number; color: string; alpha: number }>>([]);
  const animationRef = useRef<number | null>(null);
  const currentRef = useRef(0);
  const [opened, setOpened] = useState(false);
  const [current, setCurrent] = useState(0);
  const [playback, setPlayback] = useState<Playback>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const startTrack = useCallback((index: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const track = songs[index];
    currentRef.current = index;
    setCurrent(index);
    setPlayback('loading');
    setErrorMessage('');
    if (audio.src !== new URL(track.src, window.location.href).href) {
      audio.pause();
      audio.src = track.src;
      audio.load();
    }
    const attempt = audio.play();
    if (attempt) {
      attempt.then(() => setPlayback('playing')).catch((error: unknown) => {
        const message = error instanceof Error ? error.message : '';
        setErrorMessage(message.toLowerCase().includes('notallowed')
          ? 'La lecture a été bloquée par le navigateur. Appuie sur reprendre pour relancer la chanson.'
          : 'La chanson ne peut pas être lue pour le moment. Vérifie le son et réessaie.');
        setPlayback('error');
      });
    }
  }, []);

  const togglePlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playback === 'error' || !audio.src) {
      startTrack(currentRef.current);
    } else if (audio.paused) {
      setPlayback('loading');
      setErrorMessage('');
      const attempt = audio.play();
      if (attempt) {
        attempt.then(() => setPlayback('playing')).catch(() => {
          setPlayback('error');
          setErrorMessage('La chanson ne peut pas être lue pour le moment. Appuie sur reprendre pour réessayer.');
        });
      }
    } else {
      audio.pause();
    }
  }, [playback, startTrack]);

  const burst = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ['#e2457a', '#ff7fa8', '#f5a35c', '#ffd36e', '#8f7bff', '#5fd0c5'];
    const additions = Array.from({ length: 140 }, (_, i) => ({
      x: window.innerWidth / 2,
      y: window.innerHeight * 0.4,
      vx: (Math.random() - 0.5) * 14,
      vy: Math.random() * -13 - 2,
      size: Math.random() * 6 + 3,
      color: colors[i % colors.length],
      alpha: 1,
    }));
    particlesRef.current.push(...additions);
    if (animationRef.current !== null) return;
    const tick = () => {
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      particlesRef.current.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.vy += 0.35;
        particle.alpha -= 0.008;
        context.globalAlpha = Math.max(particle.alpha, 0);
        context.fillStyle = particle.color;
        context.fillRect(particle.x, particle.y, particle.size, particle.size * 1.6);
      });
      particlesRef.current = particlesRef.current.filter((particle) => particle.alpha > 0 && particle.y < window.innerHeight + 20);
      if (particlesRef.current.length) animationRef.current = window.requestAnimationFrame(tick);
      else {
        animationRef.current = null;
        context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };
    animationRef.current = window.requestAnimationFrame(tick);
  }, []);

  const openPage = () => {
    setOpened(true);
    document.body.classList.remove('lock');
    startTrack(0);
    window.setTimeout(burst, 300);
  };

  useEffect(() => {
    document.body.classList.add('lock');
    if (!opened) document.querySelector<HTMLButtonElement>('.open-button')?.focus();
    const audio = new Audio();
    audio.preload = 'none';
    audioRef.current = audio;
    const handlePlaying = () => setPlayback('playing');
    const handlePause = () => setPlayback((state) => state === 'error' ? state : 'paused');
    const handleWaiting = () => setPlayback('loading');
    const handleEnded = () => startTrack((currentRef.current + 1) % songs.length);
    const handleError = () => {
      if (!audio.src) return;
      setPlayback('error');
      setErrorMessage('Impossible de lire cette chanson. Vérifie ta connexion puis réessaie.');
    };
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    return () => {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      if (animationRef.current !== null) window.cancelAnimationFrame(animationRef.current);
      document.body.classList.remove('lock');
    };
  }, [startTrack]);

  return (
    <div className="page">
      <canvas ref={canvasRef} className="confetti" aria-hidden="true" />

      {!opened && (
        <div className="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title" aria-describedby="gate-description">
          <h2 id="gate-title" className="hand">Rose, j’ai quelque chose pour toi</h2>
          <p id="gate-description">Mets le son, prends ton temps. Ça commence quand tu appuies.</p>
          <button className="open-button hand" type="button" onClick={openPage} autoFocus>Ouvrir</button>
        </div>
      )}

      {opened && (
        <div className="music-dock" role="group" aria-label="Commandes de musique">
          <button className="dock-button" type="button" onClick={togglePlayback} aria-label={playback === 'playing' ? 'Mettre la musique en pause' : 'Reprendre la musique'}>
            {playback === 'playing' ? 'Pause' : 'Lecture'}
          </button>
          <span className="dock-label" aria-live="polite">
            {playback === 'loading' ? 'Chargement…' : `${current + 1}/4 · ${songs[current].title}`}
          </span>
        </div>
      )}

      <header className="hero" id="hero">
        <p className="sub intro">5 novembre</p>
        <button className="big hand intro" type="button" onClick={burst} aria-label="Lancer les confettis">17</button>
        <h1 className="hand intro">Joyeux anniversaire, Rose</h1>
        <p className="hint intro">Touche le 17, puis descends. J’ai mis 4 chansons pour toi.</p>
      </header>

      <main>
        <article className="letter">
          <h2 className="hand">Pour Rose</h2>
          <p>Joyeux anniversaire Rose. 17 ans, ça y est. Je voulais te l’écrire ici, avec mes mots à moi, parce qu’un simple message de deux lignes ne suffirait pas, pas cette année.</p>
          <p>Et puisqu’on est honnêtes toi et moi, je commence par le plus dur : je m’excuse. L’an dernier, j’ai zappé ton anniversaire. Pas « un peu en retard », pas « j’ai envoyé un message tard le soir ». Rien. Pas un seul mot. Le jour où j’aurais dû être le premier à t’écrire, je suis resté silencieux, et quand j’ai réalisé, c’était trop tard et j’avais honte. Je n’ai même pas osé t’envoyer un message après, comme si faire l’autruche allait arranger les choses. Ça n’a rien arrangé du tout, ça a juste rendu mon oubli encore plus gros.</p>
          <p>Tu ne l’as peut-être pas dit, ou tu as fait comme si ce n’était pas grave, mais je sais que ça a dû te faire quelque chose. Si c’était moi, j’aurais été blessé. Alors pardon. Sincèrement. Pas pardon pour faire joli, pardon parce que tu mérites mieux que ça, et que tu m’as montré mille fois que tu étais là pour moi, même quand je ne le méritais pas trop.</p>
          <p>Cette année, impossible de passer à côté : j’ai noté la date partout, j’ai même failli la tatouer sur ma main (bon, j’ai pas osé, mais l’idée y était). Et surtout, j’ai voulu faire quelque chose de vrai, qui reste, pas juste un « joyeux anniv » entre deux notifications.</p>
          <p>Ce que j’aime chez toi, je ne sais pas par où commencer. Ton rire, déjà, celui qui part tout seul et qui est contagieux même quand je n’ai pas compris la blague. Ta façon de te soucier des gens sans en faire tout un cinéma. Tes petites manies, tes humeurs, tes silences, ton regard quand tu fais semblant d’être fâchée alors que tu souris déjà. Tout ça, c’est toi, et c’est exactement ce que je ne voudrais changer pour rien au monde.</p>
          <p>Et il faut que je parle de nos appels. À chaque fois, tu te moques de ma voix. Je dis trois mots et hop, une petite imitation, un fou rire, un commentaire dont tu es très fière. Au début ça m’agaçait un peu, je l’avoue. Maintenant, si un jour tu arrêtes, je crois que je m’inquiéterais. Et il y a aussi ces moments où tu me contredis exprès, juste pour me chercher, pour voir si je vais m’énerver. Spoiler : ça marche presque à chaque fois, et tu le sais très bien. Sans oublier ta passion pour me rendre jaloux, que tu pratiques avec un talent insolent. Je fais semblant de ne pas tomber dedans, mais tu m’as grillé depuis longtemps. Le plus drôle, c’est qu’au fond je souris pendant que tu fais tout ça.</p>
          <p>Tu as 17 ans aujourd’hui, et franchement, je suis fier de la personne que tu es. Tu avances, tu apprends, tu te construis, et je trouve ça beau de voir ça de près. Je ne sais pas ce que l’année qui vient va nous réserver, mais je sais que je veux être là pour la vivre avec toi : les bons jours, les jours nuls, les fous rires, les galères, tout.</p>
          <p>Je te souhaite une année pleine de choses qui te rendent heureuse. Des réussites, des surprises, des gens qui te font du bien, du temps pour toi, des rêves qui deviennent un peu plus réels chaque mois. Et si je peux être une toute petite partie de tout ça, alors je suis le plus chanceux.</p>
          <p>J’ai aussi ajouté quelque chose de plus : 4 chansons, juste en dessous de cette lettre, que j’ai choisies pour toi. Tu les connais peut-être déjà, mais j’aimerais que tu les écoutes vraiment, le son un peu fort, en pensant à nous. Elles disent certaines choses mieux que moi. Écoute-les toutes les quatre, s’il te plaît, et dis-moi laquelle t’a le plus touchée.</p>
          <p>Voilà, c’est un peu long, je sais, je ne suis pas très fort pour faire court quand il s’agit de toi. Prends ton temps, et passe une journée magnifique. Tu le mérites, vraiment.</p>
          <p>Joyeux anniversaire, Rose. Je t’aime.</p>
          <div className="sign hand">Stephens, qui n’oubliera plus jamais ♥</div>
        </article>

        {opened && (
          <>
            <section className="extra" id="music" aria-labelledby="music-title">
              <h2 id="music-title" className="hand">4 chansons pour toi</h2>
              <p className="extra-intro">Écoute-les toutes, dans l’ordre ou comme tu veux.</p>
              <div className="track-list" aria-label="Sélection de chansons">
                {songs.map((song, index) => (
                  <button
                    key={song.title}
                    className={`track${current === index ? ' is-current' : ''}`}
                    type="button"
                    aria-current={current === index ? 'true' : undefined}
                    onClick={() => startTrack(index)}
                  >
                    <span className="track-number hand" aria-hidden="true">{index + 1}</span>
                    <span className="track-copy">{song.title}{song.artist && <small>{song.artist}</small>}</span>
                    {current === index && <span className="track-state" aria-hidden="true">{playback === 'playing' ? 'En cours' : playback === 'loading' ? 'Chargement' : playback === 'error' ? 'Erreur' : 'Choisie'}</span>}
                  </button>
                ))}
              </div>
              {playback === 'error' && (
                <div className="error-note" role="alert">
                  <div>{errorMessage}</div>
                  <button className="retry hand" type="button" onClick={() => startTrack(current)}>Reprendre la chanson</button>
                </div>
              )}
            </section>

            <section className="extra" id="walls" aria-labelledby="photos-title">
              <h2 id="photos-title" className="hand">Notre pellicule</h2>
              <div className="roll" aria-label="Photos souvenirs">
                {photos.map((photo, index) => (
                  <figure className="frame" key={photo.src}>
                    <span className="frame-number" aria-hidden="true">0{index + 1} / 02</span>
                    <img
                      src={photo.src}
                      loading="lazy"
                      decoding="async"
                      alt={index === 0 ? 'Un souvenir de Rose et Stephens' : 'Un autre souvenir de Rose et Stephens'}
                      onLoad={(event) => {
                        if (index === 0) {
                          const hero = document.getElementById('hero');
                          hero?.classList.add('has-bg');
                          if (hero) hero.style.backgroundImage = `url("${photo.src}")`;
                        }
                      }}
                    />
                    <figcaption className="hand">{photo.caption}</figcaption>
                  </figure>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default App;
