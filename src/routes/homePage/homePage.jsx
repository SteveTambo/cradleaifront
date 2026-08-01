import { useContext, useEffect, useState } from "react";
import SearchBar from "../../components/searchBar/SearchBar";
import "./homePage.scss";
import { AuthContext } from "../../context/AuthContext";
import apiRequest from "../../lib/apiRequest";

function HomePage() {
  const { currentUser } = useContext(AuthContext);

  console.log(currentUser);

  // Live counts for the stat boxes below the search bar. Null until the
  // request resolves so we can fall back to the previous static numbers
  // instead of flashing "0" while loading or if the request fails.
  const [stats, setStats] = useState({
    suburbs: null,
    listings: null,
    users: null,
  });

  useEffect(() => {
    apiRequest
      .get("/posts/stats/summary")
      .then((res) => setStats(res.data))
      .catch((err) => console.log(err));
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
            <div className="box">
              <h1>{stats.suburbs ?? "16"}+ </h1>
              <h2>Suburbs</h2>
            </div>
            <div className="box">
              <h1>{stats.listings ?? "80"}+ </h1>
              <h2>Listings</h2>
            </div>
            <div className="box">
              <h1>{stats.users ?? "100"}+ </h1>
              <h2>Users</h2>
            </div>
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
