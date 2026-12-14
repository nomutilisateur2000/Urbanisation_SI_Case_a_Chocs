import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import { AuthContext } from './useAuth';

function toUser(firebaseUser) {
  return firebaseUser
    ? { uid: firebaseUser.uid, email: firebaseUser.email }
    : null;
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(() => ({
    user: toUser(auth.currentUser),
    loading: !auth.currentUser,
  }));

  useEffect(() => {
    return onAuthStateChanged(auth, (firebaseUser) => {
      setAuthState({
        user: toUser(firebaseUser),
        loading: false,
      });
    });
  }, []);

  return <AuthContext value={authState}>{children}</AuthContext>;
}