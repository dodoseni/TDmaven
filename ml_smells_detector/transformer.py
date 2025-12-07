from torch import nn
import torch
from data_splitter import seed_everything

class PositionalEncoding(nn.Module):
    def __init__(self, d_model, max_len=5000):
        super(PositionalEncoding, self).__init__()
        pe = torch.zeros(max_len, d_model)
        position = torch.arange(0, max_len, dtype=torch.float).unsqueeze(1)
        div_term = torch.exp(torch.arange(0, d_model, 2).float() * (-torch.log(torch.tensor(10000.0)) / d_model))
        pe[:, 0::2] = torch.sin(position * div_term)
        pe[:, 1::2] = torch.cos(position * div_term)
        pe = pe.unsqueeze(0).transpose(0, 1)  # Shape: (max_len, 1, d_model)
        self.register_buffer('pe', pe)

    def forward(self, x):
        return x + self.pe[:x.size(0), :]

class SingleTransformerEncoderLayer(nn.Module):
    def __init__(self, d_model, n_heads=3, dim_feedforward=256, dropout=0.1, ffn_activation=nn.ReLU):
        super(SingleTransformerEncoderLayer, self).__init__()
        self.norm1 = nn.LayerNorm(d_model)
        self.self_attn = nn.MultiheadAttention(d_model, n_heads, dropout=dropout)
        self.norm2 = nn.LayerNorm(d_model)
        self.ffn = nn.Sequential(
            nn.Linear(d_model, dim_feedforward),
            ffn_activation(),
            nn.Linear(dim_feedforward, d_model)
        )
        self.dropout = nn.Dropout(0.1)

    def forward(self, src):
        src2 = self.norm1(src)
        attn_output, attn_weights = self.self_attn(src2, src2, src2)
        src = src + self.dropout(attn_output)
        src2 = self.norm2(src)
        ffn_output = self.ffn(src2)
        src = src + self.dropout(ffn_output)
        return src, attn_weights  # Return both src and attention weights


    
class TransformerClassifier(nn.Module):
    def __init__(self, input_dim, d_model=192, n_heads=3, dim_feedforward=256, dropout=0.1, ffn_activation=nn.ReLU, n_classes=8, no_transformer_layers=6, no_frames=100):
        super(TransformerClassifier, self).__init__()

        self.d_model = d_model
        self.no_frames = no_frames
        
        self.input_projection = nn.Linear(input_dim, d_model)
        self.class_token = nn.Parameter(torch.zeros(1, 1, d_model))  
        self.positional_encoding = PositionalEncoding(d_model, max_len=no_frames+1)
        
        self.encoder = nn.ModuleList([
            SingleTransformerEncoderLayer(d_model, n_heads, dim_feedforward, dropout, ffn_activation)
            for _ in range(no_transformer_layers)
        ])
        self.norm = nn.LayerNorm(d_model)
        
        self.mlp = nn.Sequential(
            nn.Linear(d_model, 128),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(128, n_classes)
        )
        
        self.attention_weights = []

    def forward(self, x):
        batch_size = x.size(0)
        
        x = self.input_projection(x)
        class_tokens = self.class_token.expand(batch_size, -1, -1)  
        x = torch.cat((class_tokens, x), dim=1)                     
        x = x.transpose(0, 1)                                       
        x = self.positional_encoding(x)
        
        self.attention_weights = []  # Reset attention weights for each forward pass
        
        for layer in self.encoder:
            x, attn_weights = layer(x)
            self.attention_weights.append(attn_weights)  # Store attention weights for each layer
        
        x = self.norm(x)
        class_token_output = x[0]                                   
        output = self.mlp(class_token_output)                       
        return output
    
    # Function to retrieve attention weights
    def get_attention_weights(self):
        return self.attention_weights

def train(model, train_loader, criterion, optimizer, device):
    seed_everything()
    model.train()  
    running_loss = 0.0
    correct = 0
    total = 0
    
    for i, (inputs, labels) in enumerate(train_loader):
        inputs, labels = inputs.to(device), labels.to(device)
        
        optimizer.zero_grad()  
        
        outputs = model(inputs)  
        loss = criterion(outputs, labels)  
        
        loss.backward() 
        optimizer.step() 
        
        running_loss += loss.item()
        _, predicted = torch.max(outputs, 1)
        total += labels.size(0)
        correct += (predicted == labels).sum().item()
        
        # if i % 10 == 0: 
        #     print(f'Batch {i}, Loss: {loss.item()}')
    
    avg_loss = running_loss / len(train_loader)
    accuracy = correct / total * 100
    print(f'Training Loss: {avg_loss:.4f}, Accuracy: {accuracy:.2f}%')

    return avg_loss, accuracy

def validate(model, val_loader, criterion, device):
    seed_everything()
    model.eval()  
    val_loss = 0.0
    correct = 0
    total = 0
    
    with torch.no_grad(): 
        for inputs, labels in val_loader:
            inputs, labels = inputs.to(device), labels.to(device)
            
            outputs = model(inputs)
            loss = criterion(outputs, labels)
            
            val_loss += loss.item()
            _, predicted = torch.max(outputs, 1)
            total += labels.size(0)
            correct += (predicted == labels).sum().item()
    
    avg_val_loss = val_loss / len(val_loader)
    val_accuracy = correct / total * 100
    print(f'Validation Loss: {avg_val_loss:.4f}, Accuracy: {val_accuracy:.2f}%')

    return avg_val_loss, val_accuracy