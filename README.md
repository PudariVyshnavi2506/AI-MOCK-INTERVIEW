# Professional Multi-Round AI Virtual Interview System

A polished local interview practice tool with voice-driven answers, webcam preview, domain-specific questions, and automatic scoring.

## Project Structure

- `backend/`
  - `main.py` — Flask backend serving the UI and API routes
  - `interviews.db` — SQLite database created automatically
  - `requirements.txt` — Python dependency file for backend
- `frontend/`
  - `index.html` — landing page and domain selection UI
  - `interview.html` — live interview interface
  - `css/style.css` — frontend styling
  - `js/script.js` — interview flow, speech recognition, and API calls
- `README.md` — project overview and run instructions
- `.gitignore` — ignores virtual environments, database files, and IDE metadata

## Features

- Multi-round interview flow with automatic progression
- Domain-specific technical questions (Python, Java, Web, Data Structures)
- Real-time speech transcription using the browser Web Speech API
- Webcam preview via MediaDevices API
- Automatic scoring based on keyword matching and answer length
- SQLite persistence of interview sessions and answer records
- Final feedback and performance rating

## Installation

### Prerequisites
- Python 3.8 or higher
- Modern browser with microphone and webcam support

### Setup

1. Open a terminal in the repository root.
2. Create and activate a virtual environment:
   ```powershell
   python -m venv .venv
   .venv\Scripts\Activate.ps1
   ```
3. Install dependencies:
   ```powershell
   pip install -r requirements.txt
   ```

## Running the Application

1. Start the backend server:
   ```powershell
   python backend/main.py
   ```
2. Open your browser at:
   ```text
   http://localhost:5000
   ```
3. Allow camera and microphone access when prompted.

## Usage

1. Enter your name and select a domain on the landing page.
2. Click **Start Interview**.
3. Speak your answer for each question using the microphone.
4. Submit each response and proceed through the rounds.
5. Review your final score and feedback at the end.

## API Endpoints

- `GET /` — landing page
- `GET /interview` — interview page
- `POST /start_interview` — start the interview session
- `GET /next_question` — load the next question
- `POST /submit_answer` — submit an answer for scoring
- `GET /results` — fetch final interview results

## Database Schema

The app stores interview sessions and answers in SQLite:

- `interview_sessions`
  - `id`, `session_id`, `candidate_name`, `domain`, `started_at`, `ended_at`, `total_score`, `completed`
- `answers`
  - `id`, `session_id`, `question_index`, `round_name`, `question`, `answer`, `score`, `time_taken`, `recorded_at`

## Evaluation Logic

The app evaluates each answer by:

- keyword matching against expected question keywords
- rewarding longer, relevant responses with a small bonus
- limiting the score to each question's max score

## Troubleshooting

- If the browser blocks the microphone or camera, allow permissions and refresh.
- If the server fails to start, make sure port `5000` is free and dependencies are installed.
- Best browser support is currently Chrome for speech recognition.

## Notes

- The app runs entirely locally.
- Interview data is stored in `backend/interviews.db` only.
- No third-party speech API is used.

---

**Ready to run:** `python backend/main.py` and open `http://localhost:5000`.

## Installation

### Prerequisites
- Python 3.8 or higher
- Modern web browser (Chrome, Firefox, Safari, Edge)
- Microphone and webcam permissions

### Setup Steps

1. **Clone or download the project** to your local machine

2. **Navigate to the project directory**:
   ```bash
   cd windsurf-project-3
   ```

3. **Create and activate a virtual environment** (recommended):
   ```bash
   python -m venv venv
   
   # Windows
   venv\Scripts\activate
   
   # macOS/Linux
   source venv/bin/activate
   ```

4. **Install the required dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

## Running the Application

1. **Start the Flask server**:
   ```bash
   python backend/main.py
   ```

2. **Open your web browser** and navigate to:
   ```
   http://localhost:5000
   ```

3. **Allow browser permissions** when prompted:
   - Camera access
   - Microphone access

4. **Start your interview**:
   - Enter your name
   - Click "Start Interview"
   - Answer questions using your voice

## Usage Instructions

### During the Interview

1. **Camera and Microphone**:
   - Your video will be displayed throughout the interview
   - The system records your voice answers automatically
   - Use the control buttons to toggle camera/microphone if needed

2. **Answering Questions**:
   - Speak clearly and naturally
   - Your answer will be transcribed in real-time
   - Each question has a time limit (default: 60 seconds)
   - The system automatically moves to the next question when time expires

3. **Progress Tracking**:
   - See current question number and total questions
   - Monitor remaining time for each question
   - View progress bar at the bottom

### After the Interview

1. **Results Screen**:
   - View your overall score (0-100)
   - See performance rating (Excellent, Good, Average, Needs Improvement)
   - Review detailed feedback:
     - Strengths in your answers
     - Areas for improvement
     - Specific suggestions

2. **Download Results**:
   - Click "Download Results" to save a JSON file with:
     - Complete interview data
     - Individual question scores
     - Detailed feedback
     - Transcribed answers

3. **Start New Interview**:
   - Click "Start New Interview" to begin another session

## API Endpoints

The system provides the following REST API endpoints:

- `GET /` - Load the interview landing page
- `GET /interview` - Load the live interview experience
- `POST /start_interview` - Start a new interview session
- `GET /next_question` - Fetch the next interview question
- `POST /submit_answer` - Submit your spoken answer for scoring
- `GET /results` - Retrieve final interview results

## Database Schema

### Questions Table
- `id`: Primary key
- `question_text`: Interview question
- `keywords`: Comma-separated keywords for evaluation
- `category`: Question category (Introduction, Behavioral, etc.)
- `difficulty`: Difficulty level (easy, medium, hard)
- `time_limit`: Time limit in seconds

### Interviews Table
- `id`: Primary key
- `candidate_name`: Interviewee name
- `start_time`: Interview start timestamp
- `end_time`: Interview end timestamp
- `total_score`: Overall interview score
- `status`: Interview status (in_progress, completed)

### Answers Table
- `id`: Primary key
- `interview_id`: Foreign key to interviews
- `question_id`: Foreign key to questions
- `answer_text`: Transcribed answer
- `transcription`: Raw transcription
- `score`: Answer score (0-100)
- `time_taken`: Time taken to answer

### Feedback Table
- `id`: Primary key
- `interview_id`: Foreign key to interviews
- `strengths`: JSON array of strengths
- `weaknesses`: JSON array of weaknesses
- `suggestions`: JSON array of suggestions
- `overall_rating`: Overall performance rating

## Evaluation Algorithm

The system evaluates answers using multiple factors:

1. **Keyword Matching (40% weight)**:
   - Checks for relevant keywords in the answer
   - Higher scores for more keywords found

2. **Answer Length (20% weight)**:
   - Optimal length: 20-100 words
   - Penalizes very short or overly long answers

3. **Relevance (40% weight)**:
   - Uses fuzzy string matching
   - Compares answer with question keywords
   - Measures contextual relevance

## Browser Compatibility

- **Chrome**: Full support (recommended)
- **Firefox**: Full support
- **Safari**: Full support
- **Edge**: Full support

**Note**: Speech recognition requires HTTPS in production environments.

## Troubleshooting

### Common Issues

1. **Microphone not working**:
   - Check browser permissions
   - Ensure microphone is not muted
   - Try refreshing the page

2. **Camera not displaying**:
   - Verify camera permissions
   - Check if another application is using the camera
   - Restart the browser

3. **Speech recognition errors**:
   - Use Chrome for best compatibility
   - Ensure stable internet connection
   - Speak clearly and reduce background noise

4. **Server won't start**:
   - Check if port 5000 is available
   - Verify Python dependencies are installed
   - Check for syntax errors in backend files

### Development Tips

1. **Adding new questions**:
   - Modify the `sample_questions` list in `backend/database.py`
   - Include relevant keywords for each question

2. **Adjusting evaluation**:
   - Modify weights in `backend/evaluation.py`
   - Update scoring thresholds as needed

3. **Customizing UI**:
   - Edit `static/css/style.css` for styling
   - Modify `templates/index.html` for layout changes

## Security Considerations

- All data is stored locally in SQLite database
- No external API calls for speech processing
- Camera and microphone streams are not recorded or stored
- Interview data is only accessible via local server

## License

This project is for educational and demonstration purposes.

## Support

For issues or questions:
1. Check the troubleshooting section
2. Verify all dependencies are installed
3. Ensure browser permissions are granted
4. Test with different browsers if needed

---

**Enjoy your AI Virtual Interview experience!** 🎤📹
