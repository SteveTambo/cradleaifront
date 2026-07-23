import "./list.scss";
import Card from "../card/Card";
import { AuthContext } from "../../context/AuthContext";
import { useContext } from "react";

function List({ posts }) {

  return (
    <div className="list">
      {posts.map((item) => (
        <Card key={item.id} item={item} />
      ))}
    </div>
  );
}

export default List;
