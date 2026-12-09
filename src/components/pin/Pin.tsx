import { Marker, Popup } from "react-leaflet";
import "./pin.scss";
import { Link } from "react-router-dom";
import { getCurrencyAbbr } from "../../lib/currency";
import { cloudinaryImage } from "../../lib/imageUrl";

function Pin({ item }) {
  return (
    <Marker position={[item.latitude, item.longitude]}>
      <Popup>
        <div className="popupContainer">
          {/* Popup thumbnail, a couple of hundred pixels wide at most. */}
          <img
            src={cloudinaryImage(item.images[0], 300)}
            alt=""
            loading="lazy"
            decoding="async"
          />
          <div className="textContainer">
            <Link to={`/${item.id}`}>{item.title}</Link>
            <span>{item.bedroom} bedroom</span>
            <b>
              <span aria-hidden="true" style={{ color: "#8b8f96", fontSize: "0.95rem" }}>💳</span> {item.price} {getCurrencyAbbr(item.city)}
            </b>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

export default Pin;
