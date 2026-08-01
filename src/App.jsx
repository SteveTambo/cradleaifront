import HomePage from "./routes/homePage/homePage.jsx";
import { Layout, RequireAuth } from "./routes/layout/layout.jsx";
import ListPage from "./routes/listPage/listPage";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import SinglePage from "./routes/singlePage/SinglePage.jsx";
import ProfilePage from "./routes/profilePage/profilePage.jsx";
import Login from "./routes/login/login";
import Register from "./routes/register/register";
import ProfileUpdatePage from "./routes/profileUpdatePage/profileUpdatePage.jsx";
import NewPostPage from "./routes/newPostPage/newPostPage";
import Contact from "./routes/contactUs/Contact.jsx";
import PrivacyPolicy from "./routes/privacyPolicy/PrivacyPolicy.jsx";
import Terms from "./routes/termsOfService/Terms.jsx";
import Toast from "./components/toast/Toast.jsx";
import ChatwootWidget from "./components/chatwootWidget/ChatwootWidget.jsx";
import OnboardingWalkthrough from "./components/onboardingWalkthrough/OnboardingWalkthrough.jsx";
import { useContext, useEffect } from "react";
import { useWalkthroughStore } from "./lib/walkthroughStore";
import { AuthContext } from "./context/AuthContext";

import {
  listPageLoader,
  profilePageLoader,
  singlePageLoader,
} from "./lib/loaders";

// Fix for missing marker icons in Leaflet

function App() {
  const maybeAutoOpen = useWalkthroughStore((s) => s.maybeAutoOpen);
  const { currentUser } = useContext(AuthContext);

  // Shows the tour to anyone who hasn't dismissed or completed it yet,
  // regardless of which page they land on first. Keyed by currentUser's id
  // (or the shared guest slot when signed out) so a new account signing in
  // on the same browser still gets the walkthrough, and re-runs whenever
  // the signed-in user changes (login/logout) rather than only on mount.
  useEffect(() => {
    maybeAutoOpen(currentUser?.id);
  }, [maybeAutoOpen, currentUser?.id]);

  const router = createBrowserRouter([
    {
      path: "/",
      element: <Layout />,
      children: [
        {
          path: "/",
          element: <HomePage />,
        },
        {
          path: "/contactus",
          element: <Contact />,
        },
        {
          path: "/privacy-policy",
          element: <PrivacyPolicy />,
        },
        {
          path: "/terms",
          element: <Terms />,
        },

        {
          path: "/:id",
          element: <SinglePage />,
          loader: singlePageLoader,
        },

        {
          path: "/login",
          element: <Login />,
        },
        {
          path: "/register",
          element: <Register />,
        },
      ],
    },
    {
      path: "/",
      element: <RequireAuth />,
      children: [
        {
          path: "/list",
          element: <ListPage />,
          loader: listPageLoader,
        },
        {
          path: "/profile",
          element: <ProfilePage />,
          loader: profilePageLoader,
        },
        {
          path: "/profile/update",
          element: <ProfileUpdatePage />,
        },
        {
          path: "/add",
          element: <NewPostPage />,
        },
        {
          path: "/edit/:id",
          element: <NewPostPage />,
        },
      ],
    },
  ]);

  return (
    <>
      <RouterProvider router={router} />
      <Toast />
      <ChatwootWidget />
      <OnboardingWalkthrough />
    </>
  );
}

export default App;
