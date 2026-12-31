import styles from './AuthLanding.module.css';

const POINTS = [
  { icon: '◎', title: 'Un fil, en direct', text: 'Partage des photos, des reels et suis ce que publient tes proches, en temps réel.' },
  { icon: '✦', title: 'Des conversations fluides', text: 'Messagerie instantanée, appels audio et vidéo, sans friction.' },
  { icon: '▶', title: 'Du contenu à regarder', text: 'Films, séries et chaînes en direct, accessibles directement dans l’app.' },
];

export default function AuthLanding() {
  return (
    <section className={styles.landing}>
      <div className={styles.glow} aria-hidden="true" />

      <div className={styles.content}>
        <img className={styles.logo} src="/logo.svg" alt="OMNIX" width={260} height={60} />

        <h1 className={styles.headline}>
          Un seul endroit pour rester connecté<span className={styles.dot}>.</span>
        </h1>
        <p className={styles.subhead}>
          OMNIX réunit ton fil social et tes contenus préférés.
        </p>

        <ul className={styles.points}>
          {POINTS.map((p) => (
            <li key={p.title} className={styles.point}>
              <span className={styles.pointIcon}>{p.icon}</span>
              <div>
                <p className={styles.pointTitle}>{p.title}</p>
                <p className={styles.pointText}>{p.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
