import { useContext } from "react";
import SearchBar from "../../components/searchBar/SearchBar";
import "./homePage.scss";
import { AuthContext } from "../../context/AuthContext";

function HomePage() {
  const { currentUser } = useContext(AuthContext);

  console.log(currentUser);

  return (
    <div className="homePage">
      <div className="textContainer">
        <div className="wrapper">
          <h1 className="title">Find Rentals or Plan Your Ideal Stay</h1>
          <p>
            Welcome to Cradle, your premier destination for finding the perfect
            rental or short stay. Whether you're planning a vacation or need
            temporary accommodation, we offer a wide range of options to suit
            your needs. Browse through our user-friendly listings, complete with
            detailed descriptions and photos, to find your ideal stay.
          </p>
          <SearchBar />
          <div className="boxes">
            <div className="box">
              <h1>16+ </h1>
              <h2>Counties</h2>
            </div>
            <div className="box">
              <h1>80+ </h1>
              <h2>Home Stays</h2>
            </div>
            <div className="box">
              <h1>100+ </h1>
              <h2>Rentals</h2>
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
