import os
import chromadb
from llama_cpp import Llama
from langchain.prompts import ChatPromptTemplate

class LocalLLM:
    def __init__(self, model_path="D:\PROSA\MtsTechDebt\codeanalyzer-test\src\models\llama-2-7b.Q4_K_M.gguf", chroma_path="./chroma_db"):
        """Initialize the local LLM with Llama.cpp and ChromaDB."""
        
        # Load Llama model
        self.model = Llama(model_path=model_path)
        
        # Connect to ChromaDB
        self.chroma_client = chromadb.PersistentClient(path=chroma_path)
        self.collection = self.chroma_client.get_or_create_collection(name="code_analysis_reports")#tech_debt_knowledge , code_analysis_reports

        self.MAX_INPUT_TOKENS = 300  # Leave space for LLM response
        self.MAX_OUTPUT_TOKENS = 400  # Output should fit in the 512 context

        # Define technical debt prompt
        self.technical_debt_prompt = """You are an AI expert in software engineering, specializing in identifying and mitigating technical debt.
You provide clear and structured explanations about code smells, refactoring strategies, and best practices in software development.

Definitions:
- A **code smell** is a pattern in code that may indicate a deeper problem.
- Code smells **are not bugs** but **bad design choices** that can make software harder to maintain.
- Examples include **long methods, duplicated code, and large classes**.

Use the retrieved knowledge base documents to support your response only if you have one, but also provide general knowledge when necessary.
If you do not find an answer, say you do not know.
Do NOT return raw database text without explanation.

Context:
{context}

Question:
{question}
"""

    def retrieve_relevant_documents(self, query, k=2):
        """Retrieve the most relevant documents from ChromaDB based on the query."""
        results = self.collection.query(query_texts=[query], n_results=k)
        
        # Extract documents safely
        retrieved_docs = results["documents"][0] if results.get("documents") else []
        return "\n\n".join(retrieved_docs) if retrieved_docs else "No relevant reports found."

    def generate_response(self, prompt):
        """Generate a response using Llama.cpp."""
        response = self.model(
            prompt,
            max_tokens=self.MAX_INPUT_TOKENS,
            temperature=0.7,
            top_p=0.85
        )
        
        # Extract text from response object
        #return response["choices"][0]["text"].strip()
         # Extract text from response object
        generated_text = response["choices"][0]["text"].strip()
        
        # Post-process to remove duplicate sentences
        unique_sentences = []
        for sentence in generated_text.split('. '):
            if sentence not in unique_sentences:
                unique_sentences.append(sentence)
        
        return '. '.join(unique_sentences).strip()

        


    def truncate_text(self, text, max_tokens=None):
        """Truncate text to ensure it fits within the context limit."""
        max_tokens = max_tokens or self.MAX_INPUT_TOKENS
        tokens = text.split()  # Simple tokenization
        return " ".join(tokens[:max_tokens])


    def query_rag(self, user_question):
        """Perform Retrieval-Augmented Generation (RAG) using Llama.cpp and ChromaDB."""
        
        # Retrieve relevant documents from ChromaDB(from the knowledgebase)
        context_text = self.retrieve_relevant_documents(user_question)
        
        # Format the structured prompt using LangChain(combining the context and user question)
        #prompt_template = ChatPromptTemplate.from_template(self.technical_debt_prompt)
        final_prompt = self.technical_debt_prompt.format(context=context_text, question=user_question)

        truncated_prompt = self.truncate_text(final_prompt, self.MAX_INPUT_TOKENS)
        
        # Generate response from Llama
        return self.generate_response(truncated_prompt)
    
    def add_to_knowledge_base(self, text, metadata=None):
        """Add new documents to ChromaDB."""
        self.collection.add(documents=[text], metadatas=[metadata or {}])

# Example usage
if __name__ == "__main__":
    llm = LocalLLM(model_path="D:\PROSA\MtsTechDebt\codeanalyzer-test\src\models\llama-2-7b.Q4_K_M.gguf")
    question = "what is a code smell?"
    #answer = llm.query_rag(question)
    answer=llm.generate_response(question)
    print("AI Response:", answer)
