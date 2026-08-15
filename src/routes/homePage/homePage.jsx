import { useContext, useEffect, useState } from "react";
import SearchBar from "../../components/searchBar/SearchBar";
import "./homePage.scss";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";

const DEFAULT_STATS = {
  suburbs: "16",
  listings: "80",
  users: "100",
};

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
  const { currentUser } = useContext(AuthContext);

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
            furnished or unfurnished rental. Whether you're looking for a fully
            equipped home or a space you can personalize, we offer a wide range
            of options to suit your needs. Browse through our user-friendly
            listings, complete with detailed descriptions and photos, to find
            your ideal rental.
          </p>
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
