import { useEffect, useState } from "react";
import SearchBar from "../../components/searchBar/SearchBar";
import "./homePage.scss";
import apiRequest from "../../lib/apiRequest";
import { usePlatform } from "../../lib/usePlatform";

// Served as a plain static file (see public/downloads/ and its .gitignore
// override) rather than imported, since it's a binary the build shouldn't
// try to process -- this is just the URL Vite serves it at.
const ANDROID_APK_URL = "/downloads/cradle-1.2.0.apk";

const DEFAULT_STATS = {
  suburbs: "16",
  listings: "80",
  users: "100",
};

// The standard Material Design "android" glyph -- rendered in the brand's
// own green (see .androidDownloadBtn) rather than currentColor, so it reads
// as the Android logo rather than an inherited UI color.
function AndroidIcon() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <path
        fill="#3DDC84"
        d="M6,18c0,0.55 0.45,1 1,1h1v3.5C8,23.33 8.67,24 9.5,24s1.5,-0.67 1.5,-1.5V19h2v3.5c0,0.83 0.67,1.5 1.5,1.5s1.5,-0.67 1.5,-1.5V19h1c0.55,0 1,-0.45 1,-1V8H6V18zM3.5,8C2.67,8 2,8.67 2,9.5v7c0,0.83 0.67,1.5 1.5,1.5S5,17.33 5,16.5v-7C5,8.67 4.33,8 3.5,8zM20.5,8c-0.83,0 -1.5,0.67 -1.5,1.5v7c0,0.83 0.67,1.5 1.5,1.5s1.5,-0.67 1.5,-1.5v-7C22,8.67 21.33,8 20.5,8zM15.53,2.16l1.3,-1.3c0.2,-0.2 0.2,-0.51 0,-0.71 -0.2,-0.2 -0.51,-0.2 -0.71,0l-1.48,1.48C13.85,1.23 12.95,1 12,1c-0.96,0 -1.86,0.23 -2.66,0.63L7.85,0.15c-0.2,-0.2 -0.51,-0.2 -0.71,0 -0.2,0.2 -0.2,0.51 0,0.71l1.31,1.31C6.97,3.26 6,5.01 6,7h12C18,5.01 17.03,3.26 15.53,2.16zM10,5H9V4h1V5zM15,5h-1V4h1V5z"
      />
    </svg>
  );
}

// Three placeholder boxes matching the real .box layout below, shown only
// while the real counts are loading. Same shimmer treatment as
// PostListSkeleton/ChatListSkeleton in profilePage.jsx and the skeleton
// blocks in newPostPage.jsx.
function StatsSkeleton() {
  return (
    <>
      {Array.from({ length: 3 }).map((_, i) => (
        <div className="box statsSkeletonBox" key={i} aria-hidden="true">
          <div className="skeletonStatNumber" />
          <div className="skeletonStatLabel" />
        </div>
      ))}
    </>
  );
}

function HomePage() {
  const { isPWA } = usePlatform();
  const [stats, setStats] = useState(null);
  // Was showing DEFAULT_STATS (typed-in numbers) immediately, so visitors
  // briefly saw "16+ Suburbs / 80+ Listings / 100+ Users" as if it were
  // real data before the actual count loaded in over it. Now stats starts
  // null and renders a skeleton until the real numbers arrive; the
  // hardcoded values are only a fallback if the request genuinely fails.
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    apiRequest
      .get("/posts/stats/summary")
      .then((res) => {
        if (res?.data) {
          setStats({
            suburbs: res.data.suburbs ?? DEFAULT_STATS.suburbs,
            listings: res.data.listings ?? DEFAULT_STATS.listings,
            users: res.data.users ?? DEFAULT_STATS.users,
          });
        }
      })
      .catch(() => {
        // Backend unreachable — fall back to the static numbers rather
        // than leaving the skeleton spinning forever.
        setStats(DEFAULT_STATS);
      })
      .finally(() => setStatsLoading(false));
  }, []);

  return (
    <div className="homePage">
      <div className="textContainer">
        <div className="wrapper">
          <h1 className="title">Discover Your Ideal Home Away From Home</h1>
          <p>
            Welcome to Cradle, your premier destination for finding the perfect
            shortstay or rental. Whether you're looking for a fully equipped
            home or a space you can personalize, we offer a wide range of
            options to suit your needs. Browse through our user-friendly
            listings, complete with detailed descriptions and photos, to find
            your ideal home. Built for Solana users.
          </p>
          {/* Hidden once running as the installed app itself (isPWA) --
              there's no point offering a download from inside the app
              you're already using. */}
          {!isPWA && (
            <a
              className="androidDownloadBtn"
              href={ANDROID_APK_URL}
              download
            >
              <AndroidIcon />
              <span className="androidDownloadBtnText">
                <strong>Download for Android</strong>
                <small>APK &middot; Direct download</small>
              </span>
            </a>
          )}
          <SearchBar />
          <div className="boxes">
            {statsLoading ? (
              <StatsSkeleton />
            ) : (
              <>
                <div className="box">
                  <h1>{stats.suburbs}+ </h1>
                  <h2>Suburbs</h2>
                </div>
                <div className="box">
                  <h1>{stats.listings}+ </h1>
                  <h2>Listings</h2>
                </div>
                <div className="box">
                  <h1>{stats.users}+ </h1>
                  <h2>Users</h2>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="imgContainer">
        <img src="/bg1.png" alt="" />
      </div>
    </div>
  );
}

export default HomePage;
