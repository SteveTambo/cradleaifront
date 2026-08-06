import "./listPage.scss";
import Filter from "../../components/filter/Filter";
import List from "../../components/list/List";
import Map from "../../components/map/Map";
import { Await, useLoaderData, useSearchParams } from "react-router-dom";
import { Suspense, useContext, useMemo } from "react";
import { AuthContext } from "../../context/AuthContext";
import LinearProgress from "@mui/material/LinearProgress";
import { matchesPostFilters } from "../../lib/searchFilters";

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

  return (
    <div className="listPage">
      <div className="listContainer">
        <div className="wrapper">
          <Filter />
          <Suspense fallback={<LinearProgress />}>
            <Await
              resolve={data.postResponse}
              errorElement={<p>Error loading posts!</p>}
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
            errorElement={<p>Error loading posts!</p>}
          >
            {(postResponse) => {
              const filteredPosts = (postResponse.data || []).filter((post) =>
                matchesPostFilters(post, filters),
              );

              return <Map items={filteredPosts} />;
            }}
          </Await>
        </Suspense>
      </div>
    </div>
  );
}

export default ListPage;
