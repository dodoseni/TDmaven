import chromadb
import pandas as pd
from chromadb.config import Settings
from sentence_transformers import SentenceTransformer

# Initialize Chroma client
def init_chroma_client():
    client = chromadb.PersistentClient(path="./chroma_db")
    return client

# Function to load CSV and prepare the data
def load_analysis_data(file_path):
    # Load CSV file into a DataFrame
    df = pd.read_csv(file_path)
    
    # Prepare documents for Chroma: Concatenate relevant columns into one string per row
    documents = []
    for _, row in df.iterrows():
        doc = f"Smell Name: {row['Smell/Checker Name']}\nHow to Fix: {row['How to Fix']}\nBenefits: {row['Benefits']}\nLocation: {row['Location']}\nCount: {row['Count']}"
        documents.append(doc)
    
    return documents

# Function to add documents to Chroma
def add_documents_to_chroma(documents):
    # Initialize the Chroma client
    client = init_chroma_client()

    # Load the pre-trained Sentence Transformer model for embeddings
    model = SentenceTransformer('all-MiniLM-L6-v2')  # This model is lightweight and effective for embeddings

    collection_name = "code_analysis_reports"
    try:
        collection = client.get_collection(collection_name)  # Try to get the collection
        print(f"Collection '{collection_name}' found.")
    except chromadb.errors.CollectionNotFoundError:
        print(f"Collection '{collection_name}' not found. Creating a new one.")
        collection = client.create_collection(collection_name)  # Create the collection if it doesn't exist


    # Convert documents to embeddings
    embeddings = model.encode(documents)

    # Generate unique IDs for each document
    ids = [f"doc_{i}" for i in range(len(documents))]  # Example: doc_0, doc_1, ...

    # Add the documents, IDs, and embeddings to the Chroma collection
    collection.add(
        ids=ids,  # Provide unique IDs
        documents=documents,
        #metadatas=[{}]*len(documents),  # Optional: add metadata if needed
        embeddings=embeddings
    )
# Function to retrieve and save documents from Chroma collection to a CSV file
def retrieve_and_save_documents():
    # Initialize Chroma client
    client = init_chroma_client()

    collection_name = "code_analysis_reports"
    collection = client.get_collection(collection_name)  # Get the collection

    # Retrieve documents from the collection
    documents_with_metadata = collection.get(include=["documents", "metadatas"])["documents"]

    # Create a DataFrame to store the documents
    df = pd.DataFrame(documents_with_metadata, columns=["Document"])

    # Save the documents to a CSV file
    output_path = "retrieved_documents.csv"
    df.to_csv(output_path, index=False)
    print(f"Documents have been saved to {output_path}.")

def list_all_collections():
    client = init_chroma_client()  # Initialize the Chroma client
    collections = client.list_collections()  # Get all collections
    print("Collections in the database:")
    for collection in collections:
        print(collection)  # Print the name of each collection

# Main function to load data and add it to Chroma
def main():
    file_path = "C:\\Users\\dodos\\AppData\\Local\\Programs\\Microsoft VS Code\\output\\analysis_report.csv"  # Path to the CSV file
    documents = load_analysis_data(file_path)
    add_documents_to_chroma(documents)
    print("Data has been successfully added to Chroma.")
    

      # Retrieve and save the stored content to CSV
    retrieve_and_save_documents()

    list_all_collections()

if __name__ == "__main__":
    main()
