import "./listPage.scss";
import Filter from "../../components/filter/Filter";
import List from "../../components/list/List";
import { Await, useLoaderData, useSearchParams } from "react-router-dom";
import { lazy, Suspense, useMemo } from "react";
import LinearProgress from "@mui/material/LinearProgress";
import { matchesPostFilters } from "../../lib/searchFilters";
import { getCityCenter } from "../../lib/locations";
import ErrorState from "../../components/errorState/ErrorState";
import { useMediaQuery } from "../../lib/useMediaQuery";

// The map is display:none below the desktop layout (listPage.scss), but it
// was still imported and mounted there — every phone visiting this page
// downloaded Leaflet (~51kB gzipped) to render something it would never
// see. Loaded on demand now, and only where it's actually shown.
const Map = lazy(() => import("../../components/map/Map"));

// Matches the `md` breakpoint the stylesheet hides .mapContainer at.
const DESKTOP_LAYOUT = "(min-width: 1025px)";

function ListPage() {
  const data = useLoaderData();
  const [searchParams, setSearchParams] = useSearchParams();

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

  const currentPage = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);

  const showMap = useMediaQuery(DESKTOP_LAYOUT);

  // Changing the page updates the URL, which reruns listPageLoader and
  // fetches that page from the (now server-paginated) /posts endpoint —
  // there's no client-side slicing of a full result set anymore.
  const handlePageChange = (nextPage) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("page", String(nextPage));
        return next;
      },
      { preventScrollReset: true },
    );
  };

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
                // matchesPostFilters is a stricter re-check on top of the
                // backend's own filtering (e.g. normalizing "Cape Town" vs
                // "capetown"), applied to whichever page came back. Because
                // it can drop a few posts per page, a page may render with
                // slightly fewer than pagination.pageSize cards — that's
                // expected and not a sign of missing data.
                const filteredPosts = (
                  postResponse.data?.posts || []
                ).filter((post) => matchesPostFilters(post, filters));
                const totalPages = postResponse.data?.pagination?.totalPages || 1;

                return (
                  <List
                    posts={filteredPosts}
                    page={currentPage}
                    totalPages={totalPages}
                    onPageChange={handlePageChange}
                  />
                );
              }}
            </Await>
          </Suspense>
        </div>
      </div>
      {showMap && (
        <div className="mapContainer">
          <Suspense fallback={<LinearProgress />}>
            <Await
              resolve={data.mapResponse}
              errorElement={
                <ErrorState
                  title="Map data didn't load"
                  message="We couldn't reach the server to fetch these listings."
                />
              }
            >
              {(mapResponse) => {
                // Separate fetch from the list above (data.mapResponse, not
                // data.postResponse) so the map plots every matching listing
                // regardless of which page the list is currently showing,
                // instead of losing pins as the user pages through the list.
                const filteredPosts = (
                  mapResponse.data?.posts || []
                ).filter((post) => matchesPostFilters(post, filters));

                return (
                  <Map items={filteredPosts} searchLocation={searchLocation} />
                );
              }}
            </Await>
          </Suspense>
        </div>
      )}
    </div>
  );
}

export default ListPage;
