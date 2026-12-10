# LLM Caption Maker

A small terminal app that sends a topic to Groq and prints three short, distinct social media caption options.

## Requirements

- Python 3.10 or newer
- A Groq API key. Create one in [Groq Console](https://console.groq.com/keys). Check the [Groq quickstart](https://console.groq.com/docs/quickstart) for current API and free-tier details.

## Setup

From this folder, create a virtual environment and install the dependencies:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

On Windows PowerShell, activate the virtual environment with:

```powershell
.venv\Scripts\Activate.ps1
```

Copy `.env.example` to `.env`, then replace the placeholder with your key:

```env
GROQ_API_KEY=paste_your_key_here
GROQ_MODEL=llama-3.3-70b-versatile
```

The `.env` file is ignored by Git. Never commit or share it.

## Run

```bash
python main.py
```

Enter a topic such as `a weekend hike with friends`. The app prints three caption options. Type `quit` to exit.

Choose a tone with the optional `--tone` parameter:

```bash
python main.py --tone professional
python main.py --tone funny
python main.py --tone casual
```

The Groq model can be changed with `GROQ_MODEL` in `.env` if it is available to your account.

## Troubleshooting

- **No API key found:** confirm `.env` is in this folder and that the variable is spelled `GROQ_API_KEY`.
- **Key rejected:** create or copy a valid key from Groq Console and replace the value in `.env`.
- **Rate limit/free-tier quota:** wait before retrying; free-tier limits can change.
- **Connection error:** check your internet connection.
- **Model error:** check that the model in `GROQ_MODEL` is currently available to your account.
