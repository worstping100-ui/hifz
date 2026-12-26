#!/usr/bin/env python3
"""Simple desktop app to upload new files to GitHub."""

import subprocess
import tkinter as tk
from tkinter import messagebox
import os


def git_push():
    """Run git add . && git commit && git push."""
    cwd = os.path.dirname(os.path.abspath(__file__))
    try:
        # Add all changes
        subprocess.run(["git", "add", "."], cwd=cwd, check=True, capture_output=True)
        # Commit with timestamp
        import datetime
        now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        result = subprocess.run(
            ["git", "commit", "-m", f"auto update {now}"],
            cwd=cwd,
            check=False,
            capture_output=True,
            text=True,
        )
        if result.returncode != 0 and "nothing to commit" not in result.stderr.lower():
            # Commit failed (maybe nothing to commit), that's ok
            pass
        # Integrate remote changes before pushing
        subprocess.run(["git", "pull", "--rebase"], cwd=cwd, check=True, capture_output=True)
        # Push
        subprocess.run(["git", "push"], cwd=cwd, check=True, capture_output=True)
        messagebox.showinfo("Success", "Files uploaded to GitHub!")
    except subprocess.CalledProcessError as e:
        messagebox.showerror("Error", f"Git command failed:\n{e.stderr.decode() or e}")
    except Exception as e:
        messagebox.showerror("Error", str(e))


def main():
    root = tk.Tk()
    root.title("GitHub Uploader")
    root.geometry("300x150")
    root.resizable(False, False)

    frame = tk.Frame(root, padx=20, pady=20)
    frame.pack(fill=tk.BOTH, expand=True)

    label = tk.Label(frame, text="Click to upload new files to GitHub", wraplength=280)
    label.pack(pady=(0, 15))

    btn = tk.Button(frame, text="Upload to GitHub", command=git_push, height=2, width=20)
    btn.pack()

    # Instruction note
    note = tk.Label(
        frame,
        text="Works in the project folder.\nUses existing GitHub remote.",
        fg="gray",
        justify="center",
    )
    note.pack(side=tk.BOTTOM, pady=5)

    root.mainloop()


if __name__ == "__main__":
    main()