
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebase";

import "./Auth.css"

export default function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      navigate("/");
    } catch (err) {
      console.error(err);

      const errors = {
        "auth/invalid-credential": "Email ou mot de passe incorrect.",
        "auth/user-not-found": "Aucun compte associé à cet email.",
        "auth/too-many-requests": "Trop de tentatives. Réessayez plus tard.",
      };

      setError(errors[err.code] || "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">

        <div className="auth-header">
            <div className="auth-logo">US</div>
            <h1>Bienvenue !</h1>
            <p>Connectez-vous à votre espace Urbanisation des SI.</p>
        </div>

        <form onSubmit={handleSubmit}>

          <div className="form-group">
            <label>Adresse email</label>
            <input
              type="email"
              placeholder="exemple@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label>Mot de passe</label>
            <input
              type="password"
              placeholder="Votre mot de passe"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && <div className="auth-error">{error}</div>}

          <button type="submit" disabled={loading}>
            {loading ? "Connexion..." : "Se connecter"}
          </button>

        </form>

        <div className="auth-footer">
          Vous n'avez pas de compte ?
          <Link to="/register">Créer un compte</Link>
        </div>

      </div>
    </div>
  );
}
