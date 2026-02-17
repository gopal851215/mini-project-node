const express = require('express');
const app = express();
const userModel = require('./models/user');
const postModel = require('./models/post');
const upload = require('./config/multerconfig');
const path = require('path');

const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const crypto = require('crypto');

// ================= MIDDLEWARE =================

app.set("view engine", "ejs");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// static folder for images
app.use(express.static(path.join(__dirname, 'public')));

// ================= MULTER SETUP =================





// Home
app.get('/', (req, res) => {
    res.render('index');
});


app.post('/register', async (req, res) => {
    try {
        const { username, name, age, email, password } = req.body;

        const existingUser = await userModel.findOne({ email });
        if (existingUser) {
            return res.status(400).send("User already exists");
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await userModel.create({
            username,
            name,
            age,
            email,
            password: hashedPassword
        });

        const token = jwt.sign(
            { userId: newUser._id },
            "secretkey",
            { expiresIn: "1h" }
        );

        res.cookie("token", token, { httpOnly: true });

        res.render("registersuccessful");

    } catch (error) {
        console.log(error);
        res.status(500).send("Something went wrong");
    }
});

// ================= LOGIN =================

app.get('/login', (req, res) => {
    res.render('login');
});

app.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await userModel.findOne({ email });
        if (!user) {
            return res.send("User not found");
        }

        const isValid = await bcrypt.compare(password, user.password);
        if (!isValid) {
            return res.send("Invalid password");
        }

        const token = jwt.sign(
            { userId: user._id },
            "secretkey",
            { expiresIn: "1h" }
        );

        res.cookie("token", token, { httpOnly: true });

        res.redirect("/profile");

    } catch (error) {
        console.log(error);
        res.status(500).send("Login failed");
    }
});

// ================= LOGOUT =================

app.get('/logout', (req, res) => {
    res.clearCookie("token");
    res.redirect("/login");
});

// ================= AUTH MIDDLEWARE =================

function isLoggedIn(req, res, next) {
    const token = req.cookies.token;

    if (!token) {
        return res.redirect("/login");
    }

    try {
        const decoded = jwt.verify(token, "secretkey");
        req.userId = decoded.userId;
        next();
    } catch (err) {
        res.clearCookie("token");
        return res.redirect("/login");
    }
}

// ================= PROFILE =================

app.get("/profile", isLoggedIn, async (req, res) => {
    try {
        const user = await userModel
            .findById(req.userId)
            .populate("posts");

        res.render("profile", { user });

    } catch (err) {
        res.send("Error loading profile");
    }
});

// ================= CREATE POST =================

app.post("/post", isLoggedIn, async (req, res) => {
    try {
        const user = await userModel.findById(req.userId);

        const post = await postModel.create({
            user: user._id,
            content: req.body.content
        });

        user.posts.push(post._id);
        await user.save();

        res.redirect("/profile");

    } catch (err) {
        res.send("Post failed");
    }
});

// ================= LIKE POST =================

app.post("/like/:id", isLoggedIn, async (req, res) => {
    try {
        const post = await postModel.findById(req.params.id);
        const userId = req.userId;

        const index = post.likes.indexOf(userId);

        if (index === -1) {
            post.likes.push(userId);
        } else {
            post.likes.splice(index, 1);
        }

        await post.save();

        res.redirect("/profile");

    } catch (err) {
        res.send("Like failed");
    }
});

// ================= EDIT POST =================

app.get("/edit/:id", isLoggedIn, async (req, res) => {
    const post = await postModel.findById(req.params.id);
    res.render("edit", { post });
});

app.post("/edit/:id", isLoggedIn, async (req, res) => {
    await postModel.findByIdAndUpdate(req.params.id, {
        content: req.body.content
    });

    res.redirect("/profile");
});

// ================= PROFILE UPLOAD FORM =================
app.get('/profile/upload', isLoggedIn, async (req, res) => {
    try {
        // Get logged-in user using JWT
        const user = await userModel.findById(req.userId);
        if (!user) {
            return res.redirect('/login');
        }

        res.render('profileupload', { user }); // Pass user to EJS
    } catch (err) {
        console.log(err);
        res.send("Failed to load upload page");
    }
});

// ================= HANDLE PROFILE UPLOAD =================
app.post('/profile/upload', isLoggedIn, upload.single('profilepic'), async (req, res) => {
    try {
        const user = await userModel.findById(req.userId);
        if (!user) {
            return res.redirect('/login');
        }

        // Save uploaded filename to user
        if (req.file) {
            user.profilepic = req.file.filename;
            await user.save();
        }

        res.redirect('/profile');
    } catch (err) {
        console.log(err);
        res.send("Failed to upload profile picture");
    }
});


// ================= SERVER =================

const port = 5000;
app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});
