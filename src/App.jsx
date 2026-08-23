import HomePage from "./routes/homePage/homePage.jsx";
import { Layout, RequireAuth } from "./routes/layout/layout.jsx";
import ListPage from "./routes/listPage/listPage";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import SinglePage from "./routes/singlePage/SinglePage.jsx";
import ProfilePage from "./routes/profilePage/profilePage.jsx";
import Login from "./routes/login/login";
import Register from "./routes/register/register";
import ForgotPassword from "./routes/forgotPassword/ForgotPassword.jsx";
import ResetPassword from "./routes/resetPassword/ResetPassword.jsx";
import ProfileUpdatePage from "./routes/profileUpdatePage/profileUpdatePage.jsx";
import NewPostPage from "./routes/newPostPage/newPostPage";
import Contact from "./routes/contactUs/Contact.jsx";
import PrivacyPolicy from "./routes/privacyPolicy/PrivacyPolicy.jsx";
import Terms from "./routes/termsOfService/Terms.jsx";
import Eula from "./routes/eula/Eula.jsx";
import CopyrightNotice from "./routes/copyrightNotice/CopyrightNotice.jsx";
import Toast from "./components/toast/Toast.jsx";
import ChatwootWidget from "./components/chatwootWidget/ChatwootWidget.jsx";
import RouteError from "./components/routeError/RouteError.jsx";

import {
  listPageLoader,
  profilePageLoader,
  singlePageLoader,
} from "./lib/loaders";

// Fix for missing marker icons in Leaflet

function App() {
  const router = createBrowserRouter([
    {
      path: "/",
      element: <Layout />,
      errorElement: <RouteError />,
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
          path: "/eula",
          element: <Eula />,
        },
        {
          path: "/copyright",
          element: <CopyrightNotice />,
        },

        {
          path: "/login",
          element: <Login />,
        },
        {
          path: "/register",
          element: <Register />,
        },
        {
          path: "/forgot-password",
          element: <ForgotPassword />,
        },
        {
          path: "/reset-password",
          element: <ResetPassword />,
        },
        {
          // Catch-all for any URL that matches nothing above — without
          // this, react-router has no leaf to match against and falls
          // back to its own unstyled "No routes matched" screen instead
          // of ours.
          path: "*",
          element: <RouteError notFound />,
        },
      ],
    },
    {
      path: "/",
      element: <RequireAuth />,
      errorElement: <RouteError />,
      children: [
        {
          path: "/list",
          element: <ListPage />,
          loader: listPageLoader,
          errorElement: <RouteError />,
        },
        {
          path: "/:id",
          element: <SinglePage />,
          loader: singlePageLoader,
          errorElement: <RouteError />,
        },
        {
          path: "/profile",
          element: <ProfilePage />,
          loader: profilePageLoader,
          errorElement: <RouteError />,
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
    </>
  );
}

export default App;
