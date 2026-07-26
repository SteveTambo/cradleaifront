import { useContext, useState } from "react";
import "./newPostPage.scss";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import apiRequest from "../../lib/apiRequest";
import { useToastStore } from "../../lib/toastStore";
import UploadWidget from "../../components/uploadWidget/UploadWidget";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "../../context/AuthContext";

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
  const [value, setValue] = useState("");
  const [images, setImages] = useState([]);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [location, setLocation] = useState("");
  const [suburb, setSuburb] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  const navigate = useNavigate();
  const showToast = useToastStore((state) => state.showToast);
  const { currentUser, updateUser } = useContext(AuthContext);

  const suburbs = location ? Object.keys(LOCATION_SUBURBS[location]) : [];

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

    try {
      const res = await apiRequest.post("/posts", {
        postData: {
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
        },
        postDetail: {
          desc: value,
          utilities: inputs.utilities,
          pet: inputs.pet,
          income: inputs.income,
          size: parseInt(inputs.size),
          school: parseInt(inputs.school),
          bus: parseInt(inputs.bus),
          restaurant: parseInt(inputs.restaurant),
        },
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
    } catch (err) {
      console.log(err);
      const status = err?.response?.status;
      const message = err?.response?.data?.message;

      setError(
        status === 402
          ? message || "Insufficient reward balance to create a post."
          : message || "Failed to create post.",
      );
      showToast(
        status === 402
          ? message || "Insufficient reward balance to create a post."
          : "Failed to create post.",
        status === 402 ? "info" : "error",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={`newPostPage ${isSubmitting ? "isSubmitting" : ""}`}>
      <div className="formContainer">
        <h1>Add New Post</h1>
        <div className="wrapper">
          <form onSubmit={handleSubmit}>
            <div className="item">
              <label htmlFor="title">Title</label>
              <input id="title" name="title" type="text" />
            </div>
            <div className="item">
              <label htmlFor="price">Price</label>
              <input id="price" name="price" type="number" />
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
              <input min={1} id="bedroom" name="bedroom" type="number" />
            </div>
            <div className="item">
              <label htmlFor="bathroom">Bathroom Number</label>
              <input min={1} id="bathroom" name="bathroom" type="number" />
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
              <select name="type">
                <option value="furnished" defaultChecked>
                  Furnished
                </option>
                <option value="unfurnished">Unfurnished</option>
              </select>
            </div>
            <div className="item">
              <label htmlFor="type">Property</label>
              <select name="property">
                <option value="apartment">Apartment</option>
                <option value="house">House</option>
                <option value="condo">Condo</option>
                <option value="land">Land</option>
              </select>
            </div>

            <div className="item">
              <label htmlFor="utilities">Utilities Policy</label>
              <select name="utilities">
                <option value="owner">Owner is responsible</option>
                <option value="tenant">Tenant is responsible</option>
                <option value="shared">Shared</option>
              </select>
            </div>
            <div className="item">
              <label htmlFor="pet">Pet Policy</label>
              <select name="pet">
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
              />
            </div>
            <div className="item">
              <label htmlFor="size">Total Size (sqft)</label>
              <input min={0} id="size" name="size" type="number" />
            </div>
            <div className="item">
              <label htmlFor="school">School</label>
              <input min={0} id="school" name="school" type="number" />
            </div>
            <div className="item">
              <label htmlFor="bus">bus</label>
              <input min={0} id="bus" name="bus" type="number" />
            </div>
            <div className="item">
              <label htmlFor="restaurant">Restaurant</label>
              <input min={0} id="restaurant" name="restaurant" type="number" />
            </div>
            <button
              className="sendButton"
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Posting..." : "Add"}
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
