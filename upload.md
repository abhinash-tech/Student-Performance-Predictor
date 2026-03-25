# 📤 Uploading to GitHub

Follow these steps to push this project to a GitHub repository.

---

## Prerequisites

- [Git](https://git-scm.com/downloads) installed (`git --version` to verify)
- A [GitHub](https://github.com) account

---

## Steps

### 1. Create a new repository on GitHub

1. Go to [github.com](https://github.com) and log in
2. Click **"New"** (top-left, green button)
3. Name it: `student-performance-predictor`
4. Set visibility: **Public** or **Private**
5. ❌ Do **NOT** check "Add a README" or ".gitignore" (we already have them)
6. Click **"Create repository"**
7. Copy the repository URL shown (e.g. `https://github.com/your-username/student-performance-predictor.git`)

---

### 2. Open a terminal in the project root

```bash
cd c:\student-performance-predictor
```

---

### 3. Initialize Git (skip if `.git` folder already exists)

```bash
git init
```

---

### 4. Connect to your GitHub repository

Replace `<your-repo-url>` with the URL you copied in Step 1:

```bash
git remote add origin <your-repo-url>
```

If a remote already exists, update it:

```bash
git remote set-url origin <your-repo-url>
```

---

### 5. Stage all files

```bash
git add .
```

> ✅ The `.gitignore` will automatically exclude `node_modules/`, `.env`, logs, and other sensitive files.

---

### 6. Commit

```bash
git commit -m "Initial commit"
```

---

### 7. Push to GitHub

```bash
git branch -M main
git push -u origin main
```

Enter your GitHub username and password/token when prompted.

> ⚠️ GitHub no longer accepts passwords. Use a **Personal Access Token (PAT)** instead.  
> Generate one at: **GitHub → Settings → Developer settings → Personal access tokens → Tokens (classic)**  
> Required scope: `repo`

---

## Subsequent Pushes

After the initial setup, use these commands to push future changes:

```bash
git add .
git commit -m "Your commit message"
git push
```

---

## Cloning on Another PC

Once uploaded, anyone can set it up with:

```bash
git clone https://github.com/your-username/student-performance-predictor.git
cd student-performance-predictor
```

Then follow the steps in **README.md** to complete setup.
