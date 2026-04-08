from flask import Flask, render_template, request, jsonify, session
from datetime import datetime
import sqlite3
import os
import re
import uuid

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "frontend"))

app = Flask(
    __name__, 
    template_folder=FRONTEND_DIR,
    static_folder=FRONTEND_DIR,
    static_url_path="/static"
)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "interview_system_secret_key_12345")
DB_PATH = os.path.join(BASE_DIR, "interviews.db")

# In-memory session store
interview_sessions = {}

QUESTION_ROUNDS = [
    {
        "name": "HR Interview",
        "description": "Behavioral, communication, and motivation questions.",
        "time_limit": 30,
        "questions": [
            {
                "question": "Tell me about yourself and your professional background.",
                "keywords": "background, experience, professional, career, skills, education",
                "max_score": 100
            },
            {
                "question": "What are your greatest strengths and how do they apply to this role?",
                "keywords": "strengths, skills, abilities, qualifications, expertise",
                "max_score": 100
            },
            {
                "question": "Describe a challenging situation you faced at work and how you handled it.",
                "keywords": "challenge, problem, solution, approach, outcome, teamwork",
                "max_score": 100
            }
        ]
    },
    {
        "name": "Technical Interview",
        "description": "Domain-specific technical questions tailored to your chosen role.",
        "time_limit": 30,
        "questions": {
            "python": [
                {
                    "question": "What are the most important Python language features and why do developers use them?",
                    "keywords": "python, features, readable, dynamic, libraries, interpreted",
                    "max_score": 100
                },
                {
                    "question": "How does Python handle memory management and garbage collection?",
                    "keywords": "memory management, garbage collection, reference counting, objects",
                    "max_score": 100
                }
            ],
            "java": [
                {
                    "question": "What are the main benefits of Java for enterprise applications?",
                    "keywords": "java, enterprise, platform independent, JVM, object oriented",
                    "max_score": 100
                },
                {
                    "question": "Explain how abstraction and inheritance work in Java.",
                    "keywords": "abstraction, inheritance, classes, interfaces, objects",
                    "max_score": 100
                }
            ],
            "web": [
                {
                    "question": "What is the difference between HTML, CSS, and JavaScript?",
                    "keywords": "html, css, javascript, structure, style, behavior",
                    "max_score": 100
                },
                {
                    "question": "How does responsive web design improve the user experience?",
                    "keywords": "responsive, mobile, media queries, layout, accessibility",
                    "max_score": 100
                }
            ],
            "datastructures": [
                {
                    "question": "What is the difference between arrays and linked lists?",
                    "keywords": "arrays, linked lists, memory, access, performance, ordering",
                    "max_score": 100
                },
                {
                    "question": "Explain stacks and queues with examples.",
                    "keywords": "stacks, queues, lifo, fifo, push, pop, enqueue, dequeue",
                    "max_score": 100
                }
            ]
        }
    },
    {
        "name": "Closing Round",
        "description": "Final reflection and next-step questions.",
        "time_limit": 30,
        "questions": [
            {
                "question": "Why do you want to join this company and this role?",
                "keywords": "company, role, motivation, culture, opportunity, alignment",
                "max_score": 100
            },
            {
                "question": "Where do you see yourself in five years and how will this role help you get there?",
                "keywords": "future, goals, growth, career, development, aspiration",
                "max_score": 100
            }
        ]
    }
]

ALLOWED_DOMAINS = ["python", "java", "web", "datastructures"]


def init_db():
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS interview_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT UNIQUE,
            candidate_name TEXT,
            domain TEXT,
            started_at TIMESTAMP,
            ended_at TIMESTAMP,
            total_score REAL DEFAULT 0,
            completed INTEGER DEFAULT 0
        )
    """)
    cursor.execute("""
        CREATE TABLE IF NOT EXISTS answers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            session_id TEXT,
            question_index INTEGER,
            round_name TEXT,
            question TEXT,
            answer TEXT,
            score REAL,
            time_taken INTEGER,
            recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)
    conn.commit()
    conn.close()


def build_question_list(domain):
    questions = []
    for round_number, round_info in enumerate(QUESTION_ROUNDS, start=1):
        if round_info["name"] == "Technical Interview":
            domain_questions = round_info["questions"].get(domain, [])
            for q in domain_questions:
                questions.append({
                    "round": round_number,
                    "round_name": round_info["name"],
                    "round_description": round_info["description"],
                    "time_limit": round_info["time_limit"],
                    "question": q["question"],
                    "keywords": q["keywords"],
                    "max_score": q["max_score"]
                })
        else:
            for q in round_info["questions"]:
                questions.append({
                    "round": round_number,
                    "round_name": round_info["name"],
                    "round_description": round_info["description"],
                    "time_limit": round_info["time_limit"],
                    "question": q["question"],
                    "keywords": q["keywords"],
                    "max_score": q["max_score"]
                })
    return questions


def score_answer(answer, keywords, max_score):
    if not answer or len(answer.strip()) < 3:
        return 0
    
    normalized = re.sub(r"[^a-z0-9 ]+", " ", answer.lower())
    answer_words = set([w.strip() for w in normalized.split() if w.strip()])
    keyword_list = [k.strip().lower() for k in keywords.split(",") if k.strip()]
    
    if not keyword_list:
        return 0
    
    match_count = 0
    for keyword in keyword_list:
        if keyword in answer_words or any(keyword in word for word in answer_words):
            match_count += 1
    
    base_score = int((match_count / len(keyword_list)) * max_score)
    bonus = min(10, len(answer_words) // 15)
    score = min(max_score, base_score + bonus)
    return score


def get_rating(total_score, total_questions):
    if total_questions == 0:
        return "Needs Improvement"
    average = total_score / total_questions
    if average >= 85:
        return "Excellent"
    if average >= 65:
        return "Good"
    if average >= 45:
        return "Average"
    return "Needs Improvement"


def get_decision(total_score, total_questions):
    if total_questions == 0:
        return "Rejected", "No answers were provided, so the interview cannot be accepted."
    average = total_score / total_questions
    if average >= 80:
        return (
            "Accepted",
            "Your answers demonstrated strong domain knowledge and clear communication."
        )
    if average >= 60:
        return (
            "Considered",
            "Your performance is promising. Add more specific examples and domain keywords to improve your interview outcome."
        )
    return (
        "Rejected",
        "Your answers were too brief or missed important keywords. Focus on structure, examples, and technical detail."
    )


def create_feedback(score, total_questions, domain):
    rating = get_rating(score, total_questions)
    strengths = []
    suggestions = []
    
    if rating == "Excellent":
        strengths.append("Strong answer coverage and clear communication.")
        suggestions.append("Keep using relevant keywords and concise examples.")
    elif rating == "Good":
        strengths.append("Good understanding with room to add more detail.")
        suggestions.append("Try to include more domain-specific examples.")
    elif rating == "Average":
        strengths.append("Reasonable structure, but some answers were brief.")
        suggestions.append("Expand your explanations and add a clear conclusion.")
    else:
        strengths.append("You are engaging with the questions.")
        suggestions.append("Slow down, organize your thoughts, and include more keywords.")
    
    domain_tips = ""
    if domain == "python":
        domain_tips = "Mention Python strengths like readability, libraries, and dynamic typing."
    elif domain == "java":
        domain_tips = "Focus on Java object orientation, JVM, and platform independence."
    elif domain == "web":
        domain_tips = "Highlight how HTML, CSS and JS work together for responsive web experiences."
    elif domain == "datastructures":
        domain_tips = "Use examples that show performance trade-offs and practical use cases."
    
    return {
        "rating": rating,
        "strengths": strengths,
        "suggestions": suggestions,
        "domain_specific_tips": domain_tips
    }


def save_to_db(session_id, candidate_name, domain):
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute(
            "INSERT OR IGNORE INTO interview_sessions (session_id, candidate_name, domain, started_at, completed, total_score) VALUES (?, ?, ?, ?, 0, 0)",
            (session_id, candidate_name, domain, datetime.utcnow())
        )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Database error: {e}")


def save_answer_to_db(session_id, question_index, round_name, question, answer, score, time_taken):
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO answers (session_id, question_index, round_name, question, answer, score, time_taken) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (session_id, question_index, round_name, question, answer, score, time_taken)
        )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Database error: {e}")


def mark_completed_in_db(session_id, total_score):
    try:
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute(
            "UPDATE interview_sessions SET completed = 1, ended_at = ?, total_score = ? WHERE session_id = ?",
            (datetime.utcnow(), total_score, session_id)
        )
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"Database error: {e}")


@app.route("/")
def homepage():
    return render_template("index.html")


@app.route("/interview")
def interview_page():
    return render_template("interview.html")


@app.route("/start_interview", methods=["POST"])
def start_interview():
    try:
        data = request.get_json() or {}
        domain = data.get("domain", "").strip().lower()
        candidate_name = data.get("candidate_name", "").strip()
        
        if not candidate_name:
            return jsonify({"success": False, "error": "Candidate name is required."}), 400
        if domain not in ALLOWED_DOMAINS:
            return jsonify({"success": False, "error": "Selected domain is not valid."}), 400
        
        questions = build_question_list(domain)
        if not questions:
            return jsonify({"success": False, "error": "No questions available for the selected domain."}), 400
        
        session_id = str(uuid.uuid4())
        interview_sessions[session_id] = {
            "candidate_name": candidate_name,
            "domain": domain,
            "current_question_index": 0,
            "total_score": 0,
            "total_questions": len(questions),
            "questions": questions
        }
        
        save_to_db(session_id, candidate_name, domain)
        
        session["session_id"] = session_id
        
        return jsonify({
            "success": True,
            "session_id": session_id,
            "total_questions": len(questions),
            "candidate_name": candidate_name,
            "domain": domain
        })
    except Exception as e:
        print(f"Start interview error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/next_question")
def next_question():
    try:
        session_id = session.get("session_id")
        if not session_id or session_id not in interview_sessions:
            return jsonify({"success": False, "error": "Interview has not been started."}), 400
        
        sess = interview_sessions[session_id]
        current_index = sess["current_question_index"]
        questions = sess["questions"]
        
        if current_index >= len(questions):
            return jsonify({"success": True, "interview_complete": True})
        
        question_data = questions[current_index]
        return jsonify({
            "success": True,
            "question": question_data["question"],
            "round_name": question_data["round_name"],
            "round_description": question_data["round_description"],
            "time_limit": question_data["time_limit"],
            "question_number": current_index + 1,
            "total_questions": len(questions),
            "current_round": question_data["round"],
            "interview_complete": False
        })
    except Exception as e:
        print(f"Next question error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/submit_answer", methods=["POST"])
def submit_answer():
    try:
        session_id = session.get("session_id")
        if not session_id or session_id not in interview_sessions:
            return jsonify({"success": False, "error": "Interview has not been started."}), 400
        
        data = request.get_json() or {}
        answer = data.get("answer", "").strip()
        time_taken = int(data.get("time_taken", 0))
        
        sess = interview_sessions[session_id]
        current_index = sess["current_question_index"]
        questions = sess["questions"]
        
        if current_index >= len(questions):
            return jsonify({"success": False, "error": "No question is currently available."}), 400
        
        active_question = questions[current_index]
        score = score_answer(answer, active_question["keywords"], active_question["max_score"])
        
        save_answer_to_db(
            session_id,
            current_index,
            active_question["round_name"],
            active_question["question"],
            answer,
            score,
            time_taken
        )
        
        sess["total_score"] += score
        sess["current_question_index"] += 1
        
        if sess["current_question_index"] >= len(questions):
            mark_completed_in_db(session_id, sess["total_score"])
            return jsonify({
                "success": True,
                "score": score,
                "total_score": sess["total_score"],
                "interview_complete": True
            })
        
        return jsonify({
            "success": True,
            "score": score,
            "total_score": sess["total_score"],
            "interview_complete": False
        })
    except Exception as e:
        print(f"Submit answer error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/results")
def results():
    try:
        session_id = session.get("session_id")
        if not session_id or session_id not in interview_sessions:
            return jsonify({"success": False, "error": "Interview has not been started."}), 400
        
        sess = interview_sessions[session_id]
        
        conn = sqlite3.connect(DB_PATH)
        cursor = conn.cursor()
        cursor.execute(
            "SELECT question, answer, score, round_name FROM answers WHERE session_id = ? ORDER BY question_index",
            (session_id,)
        )
        answers = cursor.fetchall()
        conn.close()
        
        total_questions = len(answers)
        total_score = sess["total_score"]
        rating = get_rating(total_score, total_questions)
        decision_status, decision_reason = get_decision(total_score, total_questions)
        feedback = create_feedback(total_score, total_questions, sess["domain"])
        
        return jsonify({
            "success": True,
            "candidate_name": sess["candidate_name"],
            "domain": sess["domain"],
            "total_score": total_score,
            "total_questions": total_questions,
            "average_score": round(total_score / total_questions, 1) if total_questions else 0,
            "rating": rating,
            "decision_status": decision_status,
            "decision_reason": decision_reason,
            "feedback": feedback,
            "answers": [
                {
                    "question": row[0],
                    "answer": row[1],
                    "score": row[2],
                    "round_name": row[3]
                }
                for row in answers
            ]
        })
    except Exception as e:
        print(f"Results error: {e}")
        return jsonify({"success": False, "error": str(e)}), 500


@app.errorhandler(404)
def page_not_found(error):
    return render_template("index.html"), 404


@app.errorhandler(500)
def server_error(error):
    print(f"Server error: {error}")
    return jsonify({"success": False, "error": "An internal error occurred."}), 500


if __name__ == "__main__":
    init_db()
    app.run(host="0.0.0.0", port=5000, debug=True)
