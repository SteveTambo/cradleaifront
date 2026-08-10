import "./listPage.scss";
import Filter from "../../components/filter/Filter";
import List from "../../components/list/List";
import Map from "../../components/map/Map";
import { Await, useLoaderData, useSearchParams } from "react-router-dom";
import { Suspense, useContext, useMemo } from "react";
import { AuthContext } from "../../context/AuthContext";
import LinearProgress from "@mui/material/LinearProgress";
import { matchesPostFilters } from "../../lib/searchFilters";
import { getCityCenter } from "../../lib/locations";
import ErrorState from "../../components/errorState/ErrorState";

function ListPage() {
  const data = useLoaderData();
  const [searchParams] = useSearchParams();

  const { updateUser, currentUser } = useContext(AuthContext);

  const filters = useMemo(
    () => ({
      city: searchParams.get("city") || "",
      suburb: searchParams.get("suburb") || "",
      type: searchParams.get("type") || "",
      property: searchParams.get("property") || "",
      minPrice: searchParams.get("minPrice") || "",
      maxPrice: searchParams.get("maxPrice") || "",
      bedroom: searchParams.get("bedroom") || "",
    }),
    [searchParams],
  );

  // Geocode whatever city text was searched for (e.g. "Cape Town") so the
  // map can move there even when no current listings match it yet -- see
  // Map's `searchLocation` prop.
  const searchLocation = useMemo(
    () => getCityCenter(filters.city),
    [filters.city],
  );

  return (
    <div className="listPage">
      <div className="listContainer">
        <div className="wrapper">
          <Filter />
          <Suspense fallback={<LinearProgress />}>
            <Await
              resolve={data.postResponse}
              errorElement={
                <ErrorState
                  title="Listings didn't load"
                  message="We couldn't reach the server to fetch these listings. Check your connection and try again."
                />
              }
            >
              {(postResponse) => {
                const filteredPosts = (postResponse.data || []).filter((post) =>
                  matchesPostFilters(post, filters),
                );

                return <List posts={filteredPosts} perPage={6} />;
              }}
            </Await>
          </Suspense>
        </div>
      </div>
      <div className="mapContainer">
        <Suspense fallback={<LinearProgress />}>
          <Await
            resolve={data.postResponse}
            errorElement={
              <ErrorState
                title="Map data didn't load"
                message="We couldn't reach the server to fetch these listings."
              />
            }
          >
            {(postResponse) => {
              const filteredPosts = (postResponse.data || []).filter((post) =>
                matchesPostFilters(post, filters),
              );

              return (
                <Map items={filteredPosts} searchLocation={searchLocation} />
              );
            }}
          </Await>
        </Suspense>
      </div>
    </div>
  );
}

export default ListPage;
