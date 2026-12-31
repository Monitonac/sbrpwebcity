import { handler } from "../server/http.js";
import { connect } from "../server/database.js";
export default handler(connect(process.env.DATABASE_URL));
