import {receive} from "./receiver";

// Минимальная точка входа для отдельного Worker с привязкой D1 с именем DB.
export default {
  fetch(request: Request, env: {DB: D1Database}) {
    if (new URL(request.url).pathname === "/api/requests") {
      return receive(request, env.DB);
    }
    return new Response("Not found", {status: 404});
  }
};

