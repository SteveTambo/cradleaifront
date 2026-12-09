import { createContext, useContext, useEffect, useState } from "react";
import { AuthContext } from "./AuthContext";

// See AuthContext.jsx -- same tradeoff, same call.
// eslint-disable-next-line react-refresh/only-export-components
export const SocketContext = createContext();

export const SocketContextProvider = ({ children }) => {
  const { currentUser } = useContext(AuthContext);
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    const url = import.meta.env.VITE_SOCKET_URL;
    if (!url) {
      // No socket server configured — skip connecting entirely instead of
      // repeatedly trying (and failing) to reach a dead default address.
      return;
    }

    // Imported here rather than at the top of the file so the client (~40kB)
    // is only fetched when there's actually a server to talk to. With
    // VITE_SOCKET_URL unset -- which is the case today -- it never loads.
    let socketInstance;
    let cancelled = false;
    import("socket.io-client").then(({ io }) => {
      if (cancelled) return;
      socketInstance = io(url);
      setSocket(socketInstance);
    });

    return () => {
      cancelled = true;
      socketInstance?.disconnect();
    };
  }, []);

  useEffect(() => {
    currentUser && socket?.emit("newUser", currentUser.id);
  }, [currentUser, socket]);

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
};
