import React from "react";
import { renderToString } from "react-dom/server";
import MyTrip from "./src/touristtabs/MyTrip.jsx";

globalThis.localStorage = {
  getItem() { return null; },
  setItem() {},
  removeItem() {},
};
globalThis.window = {
  addEventListener() {},
  removeEventListener() {},
  localStorage: globalThis.localStorage,
};
const S = { card:{}, h2:{}, muted:{}, pill:{}, btnPrimary:{}, kanban:{}, col:{}, task:{}, select:{}, btn:{}, grid2:{}, row:{} };
console.log(renderToString(React.createElement(MyTrip, { S, accessToken: null })).slice(0, 200));
