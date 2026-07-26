import { useContext, useEffect, useState } from "react";
import "./newPostPage.scss";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";
import UploadWidget from "../../components/uploadWidget/UploadWidget";
import { useNavigate, useParams } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";
import LinearProgress from "@mui/material/LinearProgress";

const LOCATION_SUBURBS = {
  Nairobi: {
    Westlands: { latitude: -1.2674, longitude: 36.807 },
    Karen: { latitude: -1.3197, longitude: 36.7089 },
    Kilimani: { latitude: -1.2921, longitude: 36.782 },
    Lavington: { latitude: -1.2797, longitude: 36.7675 },
    Parklands: { latitude: -1.2634, longitude: 36.8304 },
    Runda: { latitude: -1.2147, longitude: 36.7978 },
    Kileleshwa: { latitude: -1.2876, longitude: 36.7827 },
    Eastleigh: { latitude: -1.2833, longitude: 36.85 },
    CBD: { latitude: -1.2864, longitude: 36.8172 },
  },
  "Cape Town": {
    "Sea Point": { latitude: -33.9178, longitude: 18.3866 },
    "Camps Bay": { latitude: -33.9561, longitude: 18.3769 },
    "Green Point": { latitude: -33.9072, longitude: 18.4056 },
    Claremont: { latitude: -33.9806, longitude: 18.4653 },
    Rondebosch: { latitude: -33.9631, longitude: 18.4764 },
    Constantia: { latitude: -34.0236, longitude: 18.4241 },
    Woodstock: { latitude: -33.9278, longitude: 18.437 },
    CBD: { latitude: -33.9249, longitude: 18.4241 },
    Bellville: { latitude: -33.8947, longitude: 18.6292 },
    Durbanville: { latitude: -33.8322, longitude: 18.6483 },
  },
};

function NewPostPage() {
  // When this page is reached via /edit/:id, `id` is set and we're editing
  // an existing post instead of creating a new one — same form, same
  // submit handler, just pointed at PUT /posts/:id and pre-filled from the
  // post's current data.
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const [value, setValue] = useState("");
  const [images, setImages] = useState([]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [location, setLocation] = useState("");
  const [suburb, setSuburb] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  // Only relevant in edit mode: the form below isn't rendered until this
  // is false, so every uncontrolled input's defaultValue is correct on its
  // first (and only) real mount instead of racing the fetch.
  const [isLoadingPost, setIsLoadingPost] = useState(isEditMode);
  const [initialData, setInitialData] = useState(null);

  const navigate = useNavigate();
  const showToast = useToastStore((state) => state.showToast);
  const { currentUser, updateUser } = useContext(AuthContext);

  const suburbs = location ? Object.keys(LOCATION_SUBURBS[location] || {}) : [];

  useEffect(() => {
    if (!isEditMode) return;

    let cancelled = false;

    apiRequest
      .get(`/posts/${id}`)
      .then((res) => {
        if (cancelled) return;
        const post = res.data;

        if (currentUser && post.userId !== currentUser.id) {
          showToast("You can only edit your own listings.", "error");
          navigate(`/${id}`);
          return;
        }

        setInitialData(post);
        setValue(post.postDetail?.desc || "");
        setImages(post.images || []);
        setLocation(post.city || "");
        setSuburb(post.suburb || "");
        setLatitude(post.latitude != null ? String(post.latitude) : "");
        setLongitude(post.longitude != null ? String(post.longitude) : "");
        setIsLoadingPost(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.log(err);
        showToast("Unable to load this post for editing.", "error");
        navigate("/profile");
      });

    return () => {
      cancelled = true;
    };
    // Only ever needs to run once per page load — re-running on every
    // currentUser/navigate identity change would refetch pointlessly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEditMode]);

  const handleLocationChange = (e) => {
    setLocation(e.target.value);
    setSuburb("");
    setLatitude("");
    setLongitude("");
  };

  const handleSuburbChange = (e) => {
    const selectedSuburb = e.target.value;
    setSuburb(selectedSuburb);

    if (location && selectedSuburb) {
      const coords = LOCATION_SUBURBS[location][selectedSuburb];
      setLatitude(String(coords.latitude));
      setLongitude(String(coords.longitude));
    } else {
      setLatitude("");
      setLongitude("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const formData = new FormData(e.target);
    const inputs = Object.fromEntries(formData);

    setIsSubmitting(true);
    setError("");

    const postData = {
      title: inputs.title,
      price: parseInt(inputs.price),
      suburb: inputs.suburb,
      city: inputs.city,
      bedroom: parseInt(inputs.bedroom),
      bathroom: parseInt(inputs.bathroom),
      type: inputs.type,
      property: inputs.property,
      latitude: inputs.latitude,
      longitude: inputs.longitude,
      images: images,
    };
    const postDetail = {
      desc: value,
      utilities: inputs.utilities,
      pet: inputs.pet,
      income: inputs.income,
      size: parseInt(inputs.size),
      school: parseInt(inputs.school),
      bus: parseInt(inputs.bus),
      restaurant: parseInt(inputs.restaurant),
    };

    try {
      if (isEditMode) {
        await apiRequest.put(`/posts/${id}`, { postData, postDetail });
        showToast("Post updated successfully!");
        navigate("/" + id);
      } else {
        const res = await apiRequest.post("/posts", { postData, postDetail });
        // The server may have just spent this post's creation cost out of the
        // sender's reward balance. currentUser is only ever updated via
        // updateUser (see AuthContext) — without this, the profile page would
        // keep showing the balance from before this post was created.
        if (res.data.rewardPoints !== undefined) {
          updateUser({ ...currentUser, rewardPoints: res.data.rewardPoints });
        }

        showToast("Post created successfully!");
        navigate("/" + res.data.id);
      }
    } catch (err) {
      console.log(err);
      const status = err?.response?.status;
      const message = err?.response?.data?.message;

      setError(
        status === 402
          ? message || "Insufficient reward balance to create a post."
          : message || `Failed to ${isEditMode ? "update" : "create"} post.`,
      );
      showToast(
        status === 402
          ? message || "Insufficient reward balance to create a post."
          : `Failed to ${isEditMode ? "update" : "create"} post.`,
        status === 402 ? "info" : "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isEditMode && isLoadingPost) {
    return (
      <div className="newPostPage">
        <div className="formContainer">
          <h1>Edit Post</h1>
          <div className="wrapper postSkeleton">
            <LinearProgress />
            <div className="skeletonFields">
              {Array.from({ length: 8 }).map((_, i) => (
                <div className="skeletonItem" key={i}>
                  <div className="skeletonLabel" />
                  <div className="skeletonInput" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="sideContainer">
          <div className="skeletonImage" />
        </div>
      </div>
    );
  }

  return (
    <div className={`newPostPage ${isSubmitting ? "isSubmitting" : ""}`}>
      <div className="formContainer">
        <h1>{isEditMode ? "Edit Post" : "Add New Post"}</h1>
        <div className="wrapper">
          <form onSubmit={handleSubmit}>
            <div className="item">
              <label htmlFor="title">Title</label>
              <input
                id="title"
                name="title"
                type="text"
                defaultValue={initialData?.title}
              />
            </div>
            <div className="item">
              <label htmlFor="price">Price</label>
              <input
                id="price"
                name="price"
                type="number"
                defaultValue={initialData?.price}
              />
            </div>
            <div className="item">
              <label htmlFor="location">Location</label>
              <select
                id="location"
                name="city"
                value={location}
                onChange={handleLocationChange}
                required
              >
                <option value="">Select location</option>
                <option value="Nairobi">Nairobi</option>
                <option value="Cape Town">Cape Town</option>
              </select>
            </div>
            <div className="item description">
              <label htmlFor="desc">Description</label>
              <ReactQuill theme="snow" onChange={setValue} value={value} />
            </div>
            <div className="item">
              <label htmlFor="suburb">Suburb</label>
              <select
                id="suburb"
                name="suburb"
                value={suburb}
                onChange={handleSuburbChange}
                required
                disabled={!location}
              >
                <option value="">
                  {location ? "Select suburb" : "Select a location first"}
                </option>
                {suburbs.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="item">
              <label htmlFor="bedroom">Bedroom Number</label>
              <input
                min={1}
                id="bedroom"
                name="bedroom"
                type="number"
                defaultValue={initialData?.bedroom}
              />
            </div>
            <div className="item">
              <label htmlFor="bathroom">Bathroom Number</label>
              <input
                min={1}
                id="bathroom"
                name="bathroom"
                type="number"
                defaultValue={initialData?.bathroom}
              />
            </div>
            <input
              id="latitude"
              name="latitude"
              type="hidden"
              value={latitude}
            />
            <input
              id="longitude"
              name="longitude"
              type="hidden"
              value={longitude}
            />
            <div className="item">
              <label htmlFor="type">Type</label>
              <select name="type" defaultValue={initialData?.type || "furnished"}>
                <option value="furnished">Furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>
            <div className="item">
              <label htmlFor="type">Property</label>
              <select name="property" defaultValue={initialData?.property}>
                <option value="apartment">Apartment</option>
                <option value="house">House</option>
                <option value="condo">Condo</option>
                <option value="land">Land</option>
              </select>
            </div>

            <div className="item">
              <label htmlFor="utilities">Utilities Policy</label>
              <select
                name="utilities"
                defaultValue={initialData?.postDetail?.utilities}
              >
                <option value="owner">Owner is responsible</option>
                <option value="tenant">Tenant is responsible</option>
                <option value="shared">Shared</option>
              </select>
            </div>
            <div className="item">
              <label htmlFor="pet">Pet Policy</label>
              <select name="pet" defaultValue={initialData?.postDetail?.pet}>
                <option value="allowed">Allowed</option>
                <option value="not-allowed">Not Allowed</option>
              </select>
            </div>
            <div className="item">
              <label htmlFor="income">Income Policy</label>
              <input
                id="income"
                name="income"
                type="text"
                placeholder="Income Policy"
                defaultValue={initialData?.postDetail?.income}
              />
            </div>
            <div className="item">
              <label htmlFor="size">Total Size (sqft)</label>
              <input
                min={0}
                id="size"
                name="size"
                type="number"
                defaultValue={initialData?.postDetail?.size}
              />
            </div>
            <div className="item">
              <label htmlFor="school">School</label>
              <input
                min={0}
                id="school"
                name="school"
                type="number"
                defaultValue={initialData?.postDetail?.school}
              />
            </div>
            <div className="item">
              <label htmlFor="bus">bus</label>
              <input
                min={0}
                id="bus"
                name="bus"
                type="number"
                defaultValue={initialData?.postDetail?.bus}
              />
            </div>
            <div className="item">
              <label htmlFor="restaurant">Restaurant</label>
              <input
                min={0}
                id="restaurant"
                name="restaurant"
                type="number"
                defaultValue={initialData?.postDetail?.restaurant}
              />
            </div>
            <button
              className="sendButton"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting
                ? isEditMode
                  ? "Saving..."
                  : "Posting..."
                : isEditMode
                  ? "Save Changes"
                  : "Add"}
            </button>
            {error && <span className="error">{error}</span>}
          </form>
        </div>
      </div>
      <div className="sideContainer">
        {images.map((image, index) => (
          <img src={image} key={index} alt="" />
        ))}
        <UploadWidget
          uwConfig={{
            multiple: true,
            cloudName: "cradledev",
            uploadPreset: "cradleapp",
            folder: "posts",
            clientAllowedFormats: ["image", "video"],
            text: {
              "sources.local.title": "Upload Photos",
            },
          }}
          setState={setImages}
        />
      </div>
    </div>
  );
}

export default NewPostPage;
