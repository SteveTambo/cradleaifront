import { Marker, Popup } from "react-leaflet";
import "./pin.scss";
import { Link } from "react-router-dom";
import { getCurrencyAbbr } from "../../lib/currency";

function Pin({ item }) {
  return (
    <Marker position={[item.latitude, item.longitude]}>
      <Popup>
        <div className="popupContainer">
          <img src={item.images[0]} alt="" />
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
