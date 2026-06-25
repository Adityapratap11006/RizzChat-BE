require("dotenv").config();

let express = require("express");
let cors = require("cors");
let http = require("http");
let { Server } = require("socket.io");
let { ObjectId } = require("mongodb");

let { messageCollec, photoCollec } = require("./config/db");
let { upload, cloudinary } = require("./config/cloudinary");

let app = express();

app.use(express.json());
app.use(cors());


// Upload Image
app.post("/upload", upload.single("file"), (req, res) => {
    let obj = {
        username: req.body.username,
        caption: req.body.caption,
        file_url: req.file.path,
        file_name: req.file.filename
    };

    photoCollec.insertOne(obj)
        .then((result) => res.send(result))
        .catch((err) => res.send(err));
});


// Get All Files
app.get("/files", (req, res) => {
    photoCollec.find().toArray()
        .then((result) => res.send(result))
        .catch((err) => res.send(err));
});


// Delete File
app.delete("/delete/:id", (req, res) => {

    let id = req.params.id;
    let _id = new ObjectId(id);

    photoCollec.findOne({ _id })
        .then((obj) => {

            if (!obj) {
                return res.status(404).json({ error: "File not found" });
            }

            photoCollec.deleteOne({ _id })
                .then(() => {
                    cloudinary.uploader.destroy(obj.file_name)
                        .then(() => res.json({ success: true }))
                        .catch(() => res.json({ success: true }));
                })
                .catch((err) => res.status(500).json({ error: err.message }));

        })
        .catch((err) => res.status(500).json({ error: err.message }));
});


// Create HTTP Server
let httpServer = http.createServer(app);


// Socket.IO
let io = new Server(httpServer, {
    cors: {
        origin: "*"
    }
});

io.on("connection", (socket) => {

    console.log("Connected:", socket.id);

    // Send chat history
    socket.on("getHistory", () => {

        messageCollec.find().toArray()
            .then((result) => socket.emit("history", result))
            .catch((err) => console.log(err));

    });

    // Receive new message
    socket.on("message", (data) => {

        messageCollec.insertOne(data)
            .then(() => console.log("Saved"))
            .catch((err) => console.log(err));

        io.emit("message", data);
    });

    socket.on("disconnect", () => {
        console.log("Disconnected:", socket.id);
    });

});


// Start Server
httpServer.listen(3000, () => {
    console.log("Server is alive at 3000");
});