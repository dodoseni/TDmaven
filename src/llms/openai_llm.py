import sys
import os
from langchain.prompts import ChatPromptTemplate
from langchain_community.chat_models import ChatOpenAI
from langchain.chains import RetrievalQA
from chroma_db import init_chroma_client  # Import from your existing code
import dotenv




# Load environment variables (API keys)
dotenv.load_dotenv()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

# Initialize OpenAI LLM (using free GPT-3.5)
llm = ChatOpenAI(model="gpt-3.5-turbo", temperature=0.2, openai_api_key=OPENAI_API_KEY)

# Initialize ChromaDB Client
client = init_chroma_client()
collection_name = "code_analysis_reports"
collection = client.get_collection(collection_name)  # Get your existing collection


def retrieve_relevant_documents(query: str, k: int = 5):
    """Retrieve relevant technical debt reports from ChromaDB based on the user's query."""
    results = collection.query(
        query_texts=[query],  # Search ChromaDB using user question
        n_results=k,  # Retrieve top-k most relevant analysis reports
        include=["documents"],  # We only need the document content
    )
    return results["documents"][0] if results["documents"] else []


# Define the prompt template
technical_debt_prompt = """You are an AI expert in software engineering, specializing in identifying and mitigating technical debt.
Use the following analysis report to answer questions about code smells and refactoring strategies.
Be as detailed as possible, but do not make up any information that is not from the provided context.
If you do not know an answer, say you don't know.

Context:
{context}

Question:
{question}
"""

# Create ChatPromptTemplate
prompt_template = ChatPromptTemplate.from_template(technical_debt_prompt)


def query_llm(user_question: str) -> str:
    """Takes a user query, retrieves relevant analysis data from ChromaDB, and returns an answer."""
    context_docs = retrieve_relevant_documents(user_question, k=5)  # Retrieve top 5 documents
    context_text = "\n\n".join(context_docs) if context_docs else "No relevant reports found."

    # Format final prompt
    final_prompt = prompt_template.format(context=context_text, question=user_question)

    # Get LLM response
    response = llm.predict(final_prompt)
    return response


# Example usage
if __name__ == "__main__":
    question = "What are the most critical code smells found in my project?"
    answer = query_llm(question)
    print("AI Response:", answer)
