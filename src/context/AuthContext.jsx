import { createContext, useEffect, useState } from "react";

// This context object is imported directly in 15+ files across the app
// (auth state, chat, payments-adjacent flows). Splitting it into its own
// file purely to satisfy Fast Refresh (a dev-only HMR nicety, no
// production effect) isn't worth touching every one of those import
// sites for.
// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext();

export const AuthContextProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(
    JSON.parse(localStorage.getItem("user")) || null
  );

  const updateUser = (data) => {
    setCurrentUser(data);
  };

  useEffect(() => {
    localStorage.setItem("user", JSON.stringify(currentUser));
  }, [currentUser]);

  return (
    <AuthContext.Provider value={{ currentUser, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};
