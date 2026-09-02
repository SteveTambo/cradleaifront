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
import { LOCATION_SUBURBS } from "../../lib/locations";
import { toTokenWording } from "../../lib/textHelpers";

// ReactQuill reports an untouched/cleared editor as "<p><br></p>" rather
// than an empty string, so a plain truthiness check on `value` doesn't
// catch a description the user never actually typed anything into.
const isDescriptionEmpty = (html) =>
  !html || html.replace(/<(.|\n)*?>/g, "").trim().length === 0;

// Small inline line-icons used to give each form section a visual anchor.
// Kept as tiny local components (rather than an icon library dependency)
// since this is the only place in the app that needs this specific set.
const IconSparkle = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18" />
  </svg>
);
const IconHome = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 11.5 12 4l9 7.5" />
    <path d="M5.5 10v9a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-9" />
    <path d="M9.5 20v-6h5v6" />
  </svg>
);
const IconMapPin = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 21s7-6.1 7-11.5A7 7 0 0 0 5 9.5C5 14.9 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.3" />
  </svg>
);
const IconAlignLeft = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 6h16M4 12h11M4 18h14" />
  </svg>
);
const IconRuler = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 15.5 8.5 20 20 8.5 15.5 4Z" />
    <path d="m8 12 2 2M11 9l2 2M14 6l2 2" />
  </svg>
);
const IconShield = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3.5 5 6v5.5c0 4.6 3 8 7 9 4-1 7-4.4 7-9V6Z" />
    <path d="m9 12 2 2 4-4.5" />
  </svg>
);
const IconCompass = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="9" />
    <path d="m14.5 9.5-2 5-5 2 2-5Z" />
  </svg>
);
const IconCamera = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
    <circle cx="12" cy="13.5" r="3.3" />
  </svg>
);
const IconArrowRight = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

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

  // Generated once per mount (lazy initializer, not regenerated on
  // re-render) and reused across every submit attempt on this page load —
  // the backend's addPost dedupes on this key (see post.controller.js), so
  // if a request's response is lost to a flaky connection after the
  // server already charged and created the post, retrying with the SAME
  // key returns the existing post instead of charging a second time.
  // Only relevant in create mode; updatePost doesn't charge anything.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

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
      latitude: inputs.latitude ? String(inputs.latitude) : null,
      longitude: inputs.longitude ? String(inputs.longitude) : null,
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
        const res = await apiRequest.post("/posts", {
          postData,
          postDetail,
          idempotencyKey,
        });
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
      const message = toTokenWording(err?.response?.data?.message);

      setError(
        status === 402
          ? message || "Insufficient token balance to create a post."
          : message || `Failed to ${isEditMode ? "update" : "create"} post.`,
      );
      showToast(
        status === 402
          ? message || "Insufficient token balance to create a post."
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
        <div className="formHeader">
          <span className="formHeader__badge">
            <IconSparkle />
            {isEditMode ? "Edit listing" : "New listing"}
          </span>
          <h1>{isEditMode ? "Edit Post" : "Add New Post"}</h1>
          <p className="formHeader__subtitle">
            {isEditMode
              ? "Update the details below — changes go live as soon as you save."
              : "Share the details renters care about most. It takes about two minutes."}
          </p>
        </div>
        <div className="wrapper">
          <form onSubmit={handleSubmit}>
            <div className="formSection">
              <div className="formSection__header">
                <span className="formSection__icon">
                  <IconHome />
                </span>
                <span>
                  <span className="formSection__title">The basics</span>
                  <span className="formSection__caption">
                    What renters see first
                  </span>
                </span>
              </div>
              <div className="formSection__grid">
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
              </div>
            </div>

            <div className="formSection">
              <div className="formSection__header">
                <span className="formSection__icon">
                  <IconMapPin />
                </span>
                <span>
                  <span className="formSection__title">Location</span>
                  <span className="formSection__caption">
                    Where is this listing
                  </span>
                </span>
              </div>
              <div className="formSection__grid">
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
                    <option value="Dubai">Dubai</option>
                  </select>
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
              </div>
            </div>

            <div className="formSection">
              <div className="formSection__header">
                <span className="formSection__icon">
                  <IconAlignLeft />
                </span>
                <span>
                  <span className="formSection__title">Description</span>
                  <span className="formSection__caption">
                    Sell the space
                  </span>
                </span>
              </div>
              <div className="formSection__grid">
                <div
                  className={`item description ${descError ? "invalid" : ""}`}
                >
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
                    <span className="fieldError">
                      Description is required.
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="formSection">
              <div className="formSection__header">
                <span className="formSection__icon">
                  <IconRuler />
                </span>
                <span>
                  <span className="formSection__title">Specs & size</span>
                  <span className="formSection__caption">
                    Rooms and square footage
                  </span>
                </span>
              </div>
              <div className="formSection__grid">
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
              </div>
            </div>

            <div className="formSection">
              <div className="formSection__header">
                <span className="formSection__icon">
                  <IconShield />
                </span>
                <span>
                  <span className="formSection__title">Policies</span>
                  <span className="formSection__caption">
                    Rules for renters
                  </span>
                </span>
              </div>
              <div className="formSection__grid">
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
              </div>
            </div>

            <div className="formSection">
              <div className="formSection__header">
                <span className="formSection__icon">
                  <IconCompass />
                </span>
                <span>
                  <span className="formSection__title">Nearby</span>
                  <span className="formSection__caption">
                    Distance to essentials (km)
                  </span>
                </span>
              </div>
              <div className="formSection__grid">
                <div className="item">
                  <label htmlFor="school">
                    Distance to School (km){" "}
                    <span className="required">*</span>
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
                    Distance to Bus Stop (km){" "}
                    <span className="required">*</span>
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
              </div>
            </div>

            <button
              className="sendButton"
              type="submit"
              disabled={isSubmitting}
            >
              <span>
                {isSubmitting
                  ? isEditMode
                    ? "Saving..."
                    : "Posting..."
                  : isEditMode
                    ? "Save Changes"
                    : "Add"}
              </span>
              {!isSubmitting && <IconArrowRight />}
            </button>
            {error && <span className="error">{error}</span>}
          </form>
        </div>
      </div>
      <div className="sideContainer">
        {images.length === 0 ? (
          <div className="emptyPhotos">
            <span className="emptyPhotos__icon">
              <IconCamera />
            </span>
            <p>No photos yet</p>
            <span>
              Add a few clear shots to help renters picture the place.
            </span>
          </div>
        ) : (
          images.map((image, index) => <img src={image} key={index} alt="" />)
        )}
        <UploadWidget
          uwConfig={{
            multiple: true,
            cloudName: "cradledev",
            uploadPreset: "cradleapp",
            folder: "posts",
            clientAllowedFormats: ["image", "video"],
            // Left unset, the widget offers twelve sources — Dropbox, Box,
            // Shutterstock, Getty, iStock, Unsplash, OneDrive, SharePoint
            // and the rest — which is a long list to scroll past on a phone
            // for an app whose photos come off the phone itself. "Web
            // Address" also carries the one input we can't fix: it's inside
            // Cloudinary's cross-origin iframe, below the 16px that stops
            // mobile browsers zooming the page on focus, and no stylesheet
            // of ours can reach it.
            sources: ["local", "camera"],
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

      {isSubmitting && (
        <div className="postSubmitOverlay">
          <div className="postSubmitBackdrop" aria-hidden="true" />
          <div
            className="postSubmitDialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="post-submit-title"
          >
            <span className="postSubmitSpinner" aria-hidden="true" />
            <h2 id="post-submit-title">
              {isEditMode ? "Saving changes…" : "Adding your listing…"}
            </h2>
            <p>Don&apos;t close this tab.</p>
          </div>
        </div>
      )}
    </div>
  );
}

export default NewPostPage;
