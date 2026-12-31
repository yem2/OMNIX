import AuthLanding from '../../components/auth/AuthLanding';
import AuthForm from '../../components/auth/AuthForm';
import styles from './login.module.css';

export default function LoginPage() {
  return (
    <div className={styles.authPage}>
      <AuthLanding />
      <section style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px 24px' }}>
        <AuthForm />
      </section>
    </div>
  );
}
