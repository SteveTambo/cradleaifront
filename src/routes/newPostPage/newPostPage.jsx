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
    // High-end additions: Muthaiga, Kitisuru, and Gigiri (UN/diplomatic
    // quarter) round out the Westlands-side upmarket cluster; Spring Valley
    // and Loresho cover Lower Kabete Road; Upper Hill is Nairobi's premium
    // office/apartment district just southwest of CBD.
    Muthaiga: { latitude: -1.2492, longitude: 36.8317 },
    Kitisuru: { latitude: -1.24, longitude: 36.7688 },
    Gigiri: { latitude: -1.2325, longitude: 36.8073 },
    "Spring Valley": { latitude: -1.2458, longitude: 36.7811 },
    Loresho: { latitude: -1.2472, longitude: 36.7619 },
    "Upper Hill": { latitude: -1.2997, longitude: 36.8161 },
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
    // High-end additions: Clifton, Bantry Bay, and Fresnaye complete the
    // Atlantic Seaboard "Riviera" strip alongside Camps Bay/Sea Point;
    // Bishopscourt and Newlands are the Southern Suburbs' most exclusive
    // addresses; Hout Bay is the upscale harbour suburb further south.
    Clifton: { latitude: -33.9399, longitude: 18.3759 },
    "Bantry Bay": { latitude: -33.9275, longitude: 18.3803 },
    Fresnaye: { latitude: -33.925, longitude: 18.3875 },
    Bishopscourt: { latitude: -33.9903, longitude: 18.4458 },
    Newlands: { latitude: -33.9792, longitude: 18.45 },
    "Hout Bay": { latitude: -34.0333, longitude: 18.35 },
  },
  Lagos: {
    Ikoyi: { latitude: 6.4548, longitude: 3.4347 },
    "Victoria Island": { latitude: 6.4291, longitude: 3.4157 },
    "Lekki Phase 1": { latitude: 6.4531, longitude: 3.3958 },
    "Banana Island": { latitude: 6.467, longitude: 3.45 },
    "Ikeja GRA": { latitude: 6.5965, longitude: 3.3421 },
    Osborne: { latitude: 6.4614, longitude: 3.4195 },
    "Parkview Estate": { latitude: 6.4501, longitude: 3.4295 },
    Oniru: { latitude: 6.425, longitude: 3.435 },
    Yaba: { latitude: 6.5084, longitude: 3.3842 },
    Surulere: { latitude: 6.5, longitude: 3.35 },
  },
  "San Francisco": {
    Mission: { latitude: 37.7599, longitude: -122.4148 },
    "Pacific Heights": { latitude: 37.7925, longitude: -122.4382 },
    "Nob Hill": { latitude: 37.793, longitude: -122.4161 },
    SoMa: { latitude: 37.7785, longitude: -122.4056 },
    Marina: { latitude: 37.803, longitude: -122.4377 },
    Castro: { latitude: 37.7609, longitude: -122.435 },
    "Haight-Ashbury": { latitude: 37.7692, longitude: -122.4481 },
    "Noe Valley": { latitude: 37.7502, longitude: -122.4337 },
    "Russian Hill": { latitude: 37.8021, longitude: -122.4187 },
    "North Beach": { latitude: 37.806, longitude: -122.4103 },
    Sunset: { latitude: 37.7524, longitude: -122.4876 },
    Richmond: { latitude: 37.7806, longitude: -122.4644 },
    "Bernal Heights": { latitude: 37.7398, longitude: -122.4155 },
    "Potrero Hill": { latitude: 37.7605, longitude: -122.3985 },
    "Hayes Valley": { latitude: 37.7759, longitude: -122.4245 },
    "Financial District": { latitude: 37.7946, longitude: -122.4003 },
    "Presidio Heights": { latitude: 37.7864, longitude: -122.4522 },
    "Glen Park": { latitude: 37.7337, longitude: -122.4335 },
    Excelsior: { latitude: 37.7244, longitude: -122.4327 },
    Bayview: { latitude: 37.73, longitude: -122.3826 },
  },
};

// ReactQuill reports an untouched/cleared editor as "<p><br></p>" rather
// than an empty string, so a plain truthiness check on `value` doesn't
// catch a description the user never actually typed anything into.
const isDescriptionEmpty = (html) =>
  !html || html.replace(/<(.|\n)*?>/g, "").trim().length === 0;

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
  const [descError, setDescError] = useState(false);
  const [imagesError, setImagesError] = useState(false);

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

    const form = e.target;

    // Native inputs/selects (title, price, bedroom, bathroom, type,
    // property, utilities, pet, income, size, school, bus, restaurant,
    // location, suburb) all carry `required` now, so this single call
    // catches any of them the user skipped, focuses the first one, and
    // shows the browser's built-in tooltip — no need to reimplement that.
    if (!form.reportValidity()) {
      return;
    }

    // Description lives in ReactQuill, which isn't a real form control,
    // so it can't be caught by required/reportValidity above.
    const descEmpty = isDescriptionEmpty(value);
    setDescError(descEmpty);
    if (descEmpty) {
      setError("Please add a description before submitting.");
      showToast("Description is required.", "error");
      document.querySelector(".description .ql-editor")?.focus();
      return;
    }

    // Photos are managed by UploadWidget's own state, also outside the
    // native form, so they need their own check too.
    const noImages = images.length === 0;
    setImagesError(noImages);
    if (noImages) {
      setError("Please upload at least one photo.");
      showToast("At least one photo is required.", "error");
      return;
    }

    const formData = new FormData(form);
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
              <label htmlFor="title">
                Title <span className="required">*</span>
              </label>
              <input
                id="title"
                name="title"
                type="text"
                placeholder="e.g. Bright 2-bed apartment in Kilimani"
                defaultValue={initialData?.title}
                required
              />
            </div>
            <div className="item">
              <label htmlFor="price">
                Price <span className="required">*</span>
              </label>
              <input
                id="price"
                name="price"
                type="number"
                min={1}
                placeholder="Monthly rent"
                defaultValue={initialData?.price}
                required
              />
            </div>
            <div className="item">
              <label htmlFor="location">
                Location <span className="required">*</span>
              </label>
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
                <option value="Lagos">Lagos</option>
                <option value="San Francisco">San Francisco</option>
              </select>
            </div>
            <div className={`item description ${descError ? "invalid" : ""}`}>
              <label htmlFor="desc">
                Description <span className="required">*</span>
              </label>
              <ReactQuill
                theme="snow"
                onChange={(html) => {
                  setValue(html);
                  if (descError && !isDescriptionEmpty(html)) {
                    setDescError(false);
                  }
                }}
                value={value}
              />
              {descError && (
                <span className="fieldError">Description is required.</span>
              )}
            </div>
            <div className="item">
              <label htmlFor="suburb">
                Suburb <span className="required">*</span>
              </label>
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
              <label htmlFor="bedroom">
                Bedroom Number <span className="required">*</span>
              </label>
              <input
                min={1}
                id="bedroom"
                name="bedroom"
                type="number"
                defaultValue={initialData?.bedroom}
                required
              />
            </div>
            <div className="item">
              <label htmlFor="bathroom">
                Bathroom Number <span className="required">*</span>
              </label>
              <input
                min={1}
                id="bathroom"
                name="bathroom"
                type="number"
                defaultValue={initialData?.bathroom}
                required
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
              <label htmlFor="type">
                Type <span className="required">*</span>
              </label>
              <select
                id="type"
                name="type"
                defaultValue={initialData?.type || ""}
                required
              >
                <option value="" disabled>
                  Select type
                </option>
                <option value="furnished">Furnished</option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>
            <div className="item">
              <label htmlFor="property">
                Property <span className="required">*</span>
              </label>
              <select
                id="property"
                name="property"
                defaultValue={initialData?.property || ""}
                required
              >
                <option value="" disabled>
                  Select property type
                </option>
                <option value="apartment">Apartment</option>
                <option value="house">House</option>
                <option value="condo">Condo</option>
                <option value="land">Land</option>
              </select>
            </div>

            <div className="item">
              <label htmlFor="utilities">
                Utilities Policy <span className="required">*</span>
              </label>
              <select
                id="utilities"
                name="utilities"
                defaultValue={initialData?.postDetail?.utilities || ""}
                required
              >
                <option value="" disabled>
                  Select utilities policy
                </option>
                <option value="owner">Owner is responsible</option>
                <option value="tenant">Tenant is responsible</option>
                <option value="shared">Shared</option>
              </select>
            </div>
            <div className="item">
              <label htmlFor="pet">
                Pet Policy <span className="required">*</span>
              </label>
              <select
                id="pet"
                name="pet"
                defaultValue={initialData?.postDetail?.pet || ""}
                required
              >
                <option value="" disabled>
                  Select pet policy
                </option>
                <option value="allowed">Allowed</option>
                <option value="not-allowed">Not Allowed</option>
              </select>
            </div>
            <div className="item">
              <label htmlFor="income">
                Income Policy <span className="required">*</span>
              </label>
              <input
                id="income"
                name="income"
                type="text"
                placeholder="e.g. 2x monthly rent"
                defaultValue={initialData?.postDetail?.income}
                required
              />
            </div>
            <div className="item">
              <label htmlFor="size">
                Total Size (sqft) <span className="required">*</span>
              </label>
              <input
                min={1}
                id="size"
                name="size"
                type="number"
                defaultValue={initialData?.postDetail?.size}
                required
              />
            </div>
            <div className="item">
              <label htmlFor="school">
                Distance to School (km) <span className="required">*</span>
              </label>
              <input
                min={0}
                id="school"
                name="school"
                type="number"
                defaultValue={initialData?.postDetail?.school}
                required
              />
            </div>
            <div className="item">
              <label htmlFor="bus">
                Distance to Bus Stop (km) <span className="required">*</span>
              </label>
              <input
                min={0}
                id="bus"
                name="bus"
                type="number"
                defaultValue={initialData?.postDetail?.bus}
                required
              />
            </div>
            <div className="item">
              <label htmlFor="restaurant">
                Distance to Restaurant (km){" "}
                <span className="required">*</span>
              </label>
              <input
                min={0}
                id="restaurant"
                name="restaurant"
                type="number"
                defaultValue={initialData?.postDetail?.restaurant}
                required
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
          setState={(update) => {
            setImages(update);
            setImagesError(false);
          }}
        />
        {imagesError && (
          <span className="fieldError">
            At least one photo is required.
          </span>
        )}
      </div>
    </div>
  );
}

export default NewPostPage;
