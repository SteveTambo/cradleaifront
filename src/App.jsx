import HomePage from "./routes/homePage/homePage.jsx";
import { Layout, RequireAuth } from "./routes/layout/layout.jsx";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import Login from "./routes/login/login";
import Toast from "./components/toast/Toast.jsx";
import RouteError from "./components/routeError/RouteError.jsx";
import { useEffect } from "react";
import { onIdle } from "./lib/onIdle";

import {
  listPageLoader,
  profilePageLoader,
  singlePageLoader,
} from "./lib/loaders";

// Fix for missing marker icons in Leaflet

// Every route below except the two a visitor can land on cold (the
// homepage, and the login page RequireAuth bounces them to) is loaded on
// demand. Statically importing all of them put react-quill, leaflet,
// the lightbox and @mui in the one bundle the homepage had to download
// before it could render anything -- pages most visitors never open.
//
// react-router's own `lazy` rather than React.lazy + <Suspense>: it
// resolves the chunk as part of the navigation the router is already
// running, so there's no fallback state to design around and no flash of
// a spinner where the old page used to sit.
const lazyRoute = (load) => async () => ({ Component: (await load()).default });

const routes = [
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
        path: "/what-is-cradle",
        lazy: lazyRoute(() => import("./routes/whatIsCradle/WhatIsCradle.jsx")),
      },
      {
        path: "/contactus",
        lazy: lazyRoute(() => import("./routes/contactUs/Contact.jsx")),
      },
      {
        path: "/privacy-policy",
        lazy: lazyRoute(() => import("./routes/privacyPolicy/PrivacyPolicy.jsx")),
      },
      {
        path: "/terms",
        lazy: lazyRoute(() => import("./routes/termsOfService/Terms.jsx")),
      },
      {
        path: "/eula",
        lazy: lazyRoute(() => import("./routes/eula/Eula.jsx")),
      },
      {
        path: "/copyright",
        lazy: lazyRoute(() => import("./routes/copyrightNotice/CopyrightNotice.jsx")),
      },

      {
        path: "/login",
        element: <Login />,
      },
      {
        path: "/private/:shareToken",
        lazy: lazyRoute(() => import("./routes/singlePage/SinglePage.jsx")),
        loader: singlePageLoader,
        errorElement: <RouteError />,
      },
      {
        path: "/list",
        lazy: lazyRoute(() => import("./routes/listPage/listPage")),
        loader: listPageLoader,
        errorElement: <RouteError />,
      },
      {
        path: "/:id",
        lazy: lazyRoute(() => import("./routes/singlePage/SinglePage.jsx")),
        loader: singlePageLoader,
        errorElement: <RouteError />,
      },
      {
        path: "/register",
        lazy: lazyRoute(() => import("./routes/register/register")),
      },
      {
        path: "/forgot-password",
        lazy: lazyRoute(() => import("./routes/forgotPassword/ForgotPassword.jsx")),
      },
      {
        path: "/reset-password",
        lazy: lazyRoute(() => import("./routes/resetPassword/ResetPassword.jsx")),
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
        path: "/profile",
        lazy: lazyRoute(() => import("./routes/profilePage/profilePage.jsx")),
        loader: profilePageLoader,
        errorElement: <RouteError />,
      },
      {
        path: "/profile/update",
        lazy: lazyRoute(() => import("./routes/profileUpdatePage/profileUpdatePage.jsx")),
      },
      {
        path: "/profile/payments",
        lazy: lazyRoute(() => import("./routes/paymentSetupPage/PaymentSetupPage.jsx")),
      },
      {
        path: "/add",
        lazy: lazyRoute(() => import("./routes/newPostPage/newPostPage")),
      },
      {
        path: "/edit/:id",
        lazy: lazyRoute(() => import("./routes/newPostPage/newPostPage")),
      },
    ],
  },
];

// Created once at module scope, not per render: createBrowserRouter builds
// its own internal state (matches, loader results, subscriptions), and
// handing RouterProvider a brand new router on a re-render throws that away.
const router = createBrowserRouter(routes);

// The listing pages are where nearly everyone goes next, and their chunks
// are the heaviest (leaflet, the lightbox). Warming them once the browser
// is otherwise idle means the navigation itself doesn't pay for the
// download -- lazy routes without this trade a slow first paint for a
// stutter on the first click, which is a worse deal.
function usePrefetchLikelyRoutes() {
  useEffect(
    () =>
      onIdle(() => {
        import("./routes/listPage/listPage");
        import("./routes/singlePage/SinglePage.jsx");
      }),
    [],
  );
}

function App() {
  usePrefetchLikelyRoutes();

  return (
    <>
      <RouterProvider router={router} />
      <Toast />
    </>
  );
}

export default App;
